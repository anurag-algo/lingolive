import { Server } from "socket.io";
import { socketAuth } from "../middleware/auth.middleware.js";
import logger from "../utils/logger.js";
import { setUserOnline, setUserOffline } from "../services/presence.service.js";
import { registerMatchmakingHandlers } from "../../modules/matchmaking/matchmaking.socket.js";
import { registerCallHandlers } from "../../modules/call/call.socket.js";
import { registerRoomSocketHandlers } from "../../modules/rooms/rooms.socket.js";

let io = null;

/**
 * Initialize Socket.IO server, attach auth middleware,
 * and register module-level socket handlers.
 */
export function initSocket(httpServer) {
  const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
  const allowedOrigins = [
    clientOrigin,
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
  ].filter(Boolean);

  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          allowedOrigins.some((allowed) => allowed && origin.endsWith(".vercel.app"))
        ) {
          callback(null, true);
        } else {
          callback(new Error(`Socket CORS policy: Origin ${origin} not allowed`));
        }
      },
      credentials: true,
      methods: ["GET", "POST"],
    },
    connectionStateRecovery: {
      // Allow clients to recover state after a brief disconnect
      maxDisconnectionDuration: 2 * 60 * 1000, // 2 minutes
    },
  });

  // Authenticate every socket connection
  io.use(socketAuth);

  io.on("connection", async (socket) => {
    const userId = socket.userId;
    logger.debug(`Socket connected: user=${userId} socket=${socket.id}`);

    // Track online presence
    await setUserOnline(userId, socket.id);

    // Broadcast online status to all connected clients
    io.emit("USER_STATUS_UPDATE", { userId, isOnline: true });

    socket.on("disconnect", async () => {
      logger.debug(`Socket disconnected: user=${userId} socket=${socket.id}`);
      await setUserOffline(userId, socket.id);
      io.emit("USER_STATUS_UPDATE", { userId, isOnline: false });
    });

    // Room for direct messaging (each user joins their own room)
    socket.join(`user:${userId}`);

    // Register module socket handlers
    registerMatchmakingHandlers(io, socket);
    registerCallHandlers(io, socket);
    registerRoomSocketHandlers(io, socket);
  });

  logger.info("Socket.IO initialized");
  return io;
}

export function getIO() {
  if (!io) throw new Error("Socket.IO not initialized");
  return io;
}

/**
 * Send an event to a specific user by userId.
 * Gracefully no-ops if user is offline.
 */
export function emitToUser(userId, event, data) {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, data);
}

export default { initSocket, getIO, emitToUser };
