import "express-async-errors";
import express from "express";
import "dotenv/config";
import cookieParser from "cookie-parser";
import cors from "cors";
import path from "path";
import { createServer } from "http";
import helmet from "helmet";
import morgan from "morgan";

// Shared infrastructure
import { connectDB } from "./shared/lib/db.js";
import { connectRedis } from "./shared/lib/redis.js";
import { initSocket } from "./shared/lib/socket.js";
import { globalErrorHandler } from "./shared/middleware/error.middleware.js";
import { apiLimiter } from "./shared/middleware/rateLimit.middleware.js";
import logger from "./shared/utils/logger.js";

// Feature modules
import authRoutes from "./modules/auth/auth.routes.js";
import usersRoutes from "./modules/users/users.routes.js";
import messagesRoutes from "./modules/messages/messages.routes.js";
import notificationsRoutes from "./modules/notifications/notifications.routes.js";
import reportsRoutes from "./modules/reports/reports.routes.js";
import roomsRoutes from "./modules/rooms/rooms.routes.js";

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 5001;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

// ─── Security ────────────────────────────────────────────────────────────────

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: false, // Configured per-env if needed
  })
);

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// ─── Parsing ─────────────────────────────────────────────────────────────────

app.use(express.json({ limit: "10kb" })); // Prevent large payload attacks
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ─── Logging ─────────────────────────────────────────────────────────────────

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// ─── Rate Limiting ───────────────────────────────────────────────────────────

app.use("/api", apiLimiter);

// ─── Routes ──────────────────────────────────────────────────────────────────

app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/messages", messagesRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/rooms", roomsRoutes);

// Health check endpoint with infrastructure status
app.get("/api/health", async (req, res) => {
  const mongoose = (await import("mongoose")).default;
  const { getRedisClient } = await import("./shared/lib/redis.js");

  const dbState = mongoose.connection.readyState; // 1 = connected
  const dbConnected = dbState === 1;

  const redis = getRedisClient();
  const redisConnected = redis !== null && redis.status === "ready";

  const isHealthy = dbConnected; // Redis failure is soft-degraded

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? "ok" : "degraded",
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
    services: {
      database: dbConnected ? "connected" : "disconnected",
      redis: redisConnected ? "connected" : "unavailable",
    },
  });
});

// ─── Production Static Files ─────────────────────────────────────────────────

const __dirname = path.resolve();
if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "../frontend/dist")));
  app.get("*", (req, res) => {
    if (!req.path.startsWith("/api")) {
      res.sendFile(path.join(__dirname, "../frontend", "dist", "index.html"));
    }
  });
}

// ─── 404 Handler ─────────────────────────────────────────────────────────────

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ─── Global Error Handler (MUST be last) ─────────────────────────────────────

app.use(globalErrorHandler);

// ─── Server Startup ───────────────────────────────────────────────────────────

const startServer = async () => {
  try {
    await connectDB();
    await connectRedis();

    // Attach Socket.IO to the HTTP server
    initSocket(httpServer);

    httpServer.listen(PORT, () => {
      logger.info(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV}]`);
    });

    // Graceful shutdown
    const handleShutdown = (signal) => {
      logger.info(`${signal} received, shutting down gracefully...`);
      httpServer.close(async () => {
        const { disconnectRedis } = await import("./shared/lib/redis.js");
        await disconnectRedis();
        logger.info("HTTP server and Redis connection closed cleanly.");
        process.exit(0);
      });
    };

    process.on("SIGTERM", () => handleShutdown("SIGTERM"));
    process.on("SIGINT", () => handleShutdown("SIGINT"));
  } catch (error) {
    logger.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
