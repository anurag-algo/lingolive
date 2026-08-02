import Redis from "ioredis";
import logger from "../utils/logger.js";

let redisClient = null;
let isInitializing = false;

/**
 * Parse and normalize Redis URL & options for Local Redis, Render, and Upstash Cloud.
 */
function getRedisConfig() {
  let url = process.env.REDIS_URL || "redis://localhost:6379";

  // Automatically upgrade Upstash URLs to TLS (rediss://)
  if (url.includes("upstash.io") && url.startsWith("redis://")) {
    url = url.replace("redis://", "rediss://");
    logger.info("Upgraded Upstash Redis URL to TLS (rediss://)");
  }

  const isTls = url.startsWith("rediss://") || url.includes("upstash.io");

  const options = {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: true,
    connectTimeout: 10000,
    retryStrategy(times) {
      const maxRetries = 5;
      if (times > maxRetries) {
        logger.error(`[Redis] Max reconnection attempts (${maxRetries}) reached. Stopping reconnect strategy.`);
        return null; // Stop retrying cleanly
      }
      const delay = Math.min(times * 500, 5000);
      logger.warn(`[Redis] Reconnecting attempt #${times} in ${delay}ms...`);
      return delay;
    },
  };

  if (isTls) {
    options.tls = {
      rejectUnauthorized: false, // Compatibility for Upstash / Render TLS proxies
    };
  }

  return { url, options };
}

/**
 * Singleton Redis Connector
 */
export async function connectRedis() {
  // If already connected or connecting, return singleton
  if (redisClient && (redisClient.status === "ready" || redisClient.status === "connecting")) {
    return redisClient;
  }

  if (isInitializing) return redisClient;
  isInitializing = true;

  try {
    const { url, options } = getRedisConfig();
    logger.info(`[Redis] Connecting to ${url.replace(/:[^:@]+@/, ":****@")}...`);

    const client = new Redis(url, options);

    // Structured Event Listeners
    client.on("connect", () => {
      logger.info("[Redis] TCP socket connected");
    });

    client.on("ready", () => {
      logger.info("Redis ready");
    });

    client.on("error", (err) => {
      logger.error("[Redis Error]", err.message || err);
    });

    client.on("close", () => {
      logger.warn("[Redis] Connection closed");
    });

    client.on("end", () => {
      logger.warn("[Redis] Connection ended permanently");
    });

    await client.connect();
    redisClient = client;
    isInitializing = false;
    return redisClient;
  } catch (error) {
    logger.warn(`[Redis] Connection failed: ${error.message} — Continuing application cleanly without Redis`);
    redisClient = null;
    isInitializing = false;
    return null;
  }
}

/**
 * Get current singleton Redis client
 */
export function getRedisClient() {
  return redisClient;
}

/**
 * Graceful Redis Disconnect during server shutdown
 */
export async function disconnectRedis() {
  if (!redisClient) return;
  try {
    logger.info("[Redis] Disconnecting client gracefully...");
    await redisClient.quit();
  } catch (err) {
    logger.warn("[Redis] Force disconnecting client:", err.message);
    redisClient.disconnect();
  } finally {
    redisClient = null;
  }
}

/**
 * Safe Redis operation — soft-degrades cleanly if Redis is unavailable or disconnected
 */
export async function safeRedis(fn) {
  if (!redisClient || redisClient.status !== "ready") {
    return null;
  }
  try {
    return await fn(redisClient);
  } catch (err) {
    logger.error("[Redis Operation Error]", err.message);
    return null;
  }
}

export default { connectRedis, getRedisClient, disconnectRedis, safeRedis };
