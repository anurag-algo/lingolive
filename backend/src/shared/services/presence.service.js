import Redis from "ioredis";
import User from "../../models/User.js";
import { getRedisClient, safeRedis } from "../lib/redis.js";
import logger from "../utils/logger.js";

const ONLINE_USERS_KEY = "online_users";
const USER_SOCKETS_PREFIX = "user_sockets:";

/**
 * Marks a user as online in Redis and updates their DB status.
 */
export async function setUserOnline(userId, socketId) {
  if (!userId) return;
  const strUserId = userId.toString();

  // Add socket ID to user's active sockets set in Redis
  await safeRedis(async (redis) => {
    await redis.sadd(`${USER_SOCKETS_PREFIX}${strUserId}`, socketId);
    await redis.hset(ONLINE_USERS_KEY, strUserId, Date.now());
  });

  // Update MongoDB presence
  try {
    await User.findByIdAndUpdate(strUserId, {
      isOnline: true,
      lastSeen: new Date(),
    });
  } catch (err) {
    logger.error(`Failed to update DB online status for user ${strUserId}:`, err.message);
  }
}

/**
 * Removes a socket ID for a user. If no sockets remain, marks user offline.
 */
export async function setUserOffline(userId, socketId) {
  if (!userId) return;
  const strUserId = userId.toString();

  let remainingSockets = 0;

  await safeRedis(async (redis) => {
    await redis.srem(`${USER_SOCKETS_PREFIX}${strUserId}`, socketId);
    remainingSockets = await redis.scard(`${USER_SOCKETS_PREFIX}${strUserId}`);

    if (remainingSockets === 0) {
      await redis.hdel(ONLINE_USERS_KEY, strUserId);
    }
  });

  // Only update DB to offline if all socket connections for this user are gone
  if (remainingSockets === 0) {
    try {
      await User.findByIdAndUpdate(strUserId, {
        isOnline: false,
        lastSeen: new Date(),
      });
    } catch (err) {
      logger.error(`Failed to update DB offline status for user ${strUserId}:`, err.message);
    }
  }
}

/**
 * Checks if a specific user is currently online.
 */
export async function isUserOnline(userId) {
  if (!userId) return false;
  const strUserId = userId.toString();

  const isOnlineInRedis = await safeRedis(async (redis) => {
    return await redis.hexists(ONLINE_USERS_KEY, strUserId);
  });

  if (isOnlineInRedis !== null) {
    return isOnlineInRedis === 1;
  }

  // Fallback to MongoDB if Redis is unavailable
  const user = await User.findById(strUserId).select("isOnline");
  return user?.isOnline || false;
}

/**
 * Gets array of all online user IDs.
 */
export async function getOnlineUserIds() {
  const onlineIds = await safeRedis(async (redis) => {
    return await redis.hkeys(ONLINE_USERS_KEY);
  });

  if (onlineIds !== null) return onlineIds;

  // Fallback to DB
  const users = await User.find({ isOnline: true }).select("_id");
  return users.map((u) => u._id.toString());
}
