import Redis from "ioredis";
import logger from "../utils/logger.js";

let redisClient = null;

export async function connectRedis() {
  try {
    redisClient = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => {
        if (times > 10) {
          logger.error("Redis: max reconnection attempts reached");
          return null; // Stop retrying
        }
        return Math.min(times * 200, 3000);
      },
      lazyConnect: true,
    });

    redisClient.on("connect", () => logger.info("Redis connected"));
    redisClient.on("error", (err) => logger.error("Redis error:", err.message));
    redisClient.on("reconnecting", () => logger.warn("Redis reconnecting..."));

    await redisClient.connect();
    return redisClient;
  } catch (error) {
    logger.warn(`Redis unavailable: ${error.message} — continuing without Redis`);
    redisClient = null;
    return null;
  }
}

export function getRedisClient() {
  return redisClient;
}

/**
 * Safe Redis operation — no-ops if Redis is unavailable.
 */
export async function safeRedis(fn) {
  if (!redisClient) return null;
  try {
    return await fn(redisClient);
  } catch (err) {
    logger.error("Redis operation failed:", err.message);
    return null;
  }
}

export default { connectRedis, getRedisClient, safeRedis };
