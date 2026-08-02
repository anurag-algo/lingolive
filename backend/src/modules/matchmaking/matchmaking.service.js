import { randomUUID } from "node:crypto";
import { safeRedis } from "../../shared/lib/redis.js";
import logger from "../../shared/utils/logger.js";
import User from "../../models/User.js";

const QUEUE_PREFIX = "matchmaking:queue:";
const USER_IN_QUEUE_KEY = "matchmaking:user:";

// In-memory queue fallback if Redis is unavailable
const localQueueMap = new Map(); // mode -> Array of entry objects
const localUserMap = new Map();  // userId -> entry object

/**
 * Join the matchmaking queue.
 * Matches users strictly based on the language they want to learn.
 */
export async function joinQueue(userId, socketId, options = {}) {
  const { mode = "video", learningLanguage = "", nativeLanguage = "" } = options;
  const queueKey = `${QUEUE_PREFIX}${mode}`;
  const strUserId = userId.toString();

  // Fetch full user profile
  const user = await User.findById(strUserId).select("fullName nativeLanguage learningLanguage languageLevel profilePic");
  if (!user) throw new Error("User not found");

  const targetLearningLang = (learningLanguage || user.learningLanguage || "").toLowerCase();

  const entry = {
    userId: strUserId,
    socketId,
    mode,
    nativeLanguage: (nativeLanguage || user.nativeLanguage || "").toLowerCase(),
    learningLanguage: targetLearningLang,
    languageLevel: user.languageLevel || "A1",
    joinedAt: Date.now(),
  };

  // Prevent duplicate queue entries for this user
  await removeFromQueue(strUserId);

  // 1. Try to find an immediate match among waiting users in the queue
  const match = await findMatchCandidate(entry, queueKey, mode);

  if (match) {
    // Remove both users from queue to prevent duplicate matches/sessions
    await removeFromQueue(match.userId);
    await removeFromQueue(strUserId);

    const sessionId = `session_${randomUUID()}`;
    logger.info(`Quick Match success! User ${strUserId} matched with ${match.userId} (Learning: ${targetLearningLang}, Session: ${sessionId})`);

    return {
      matched: true,
      sessionId,
      peer1: { userId: strUserId, socketId, role: "initiator", user },
      peer2: { userId: match.userId, socketId: match.socketId, role: "receiver", user: match.userProfile },
    };
  }

  // 2. No immediate match found — store user in queue
  const redisSuccess = await safeRedis(async (redis) => {
    await redis.set(`${USER_IN_QUEUE_KEY}${strUserId}`, JSON.stringify(entry), "EX", 300);
    await redis.rpush(queueKey, JSON.stringify(entry));
    return true;
  });

  if (!redisSuccess) {
    // Fallback to in-memory queue
    localUserMap.set(strUserId, entry);
    if (!localQueueMap.has(mode)) localQueueMap.set(mode, []);
    localQueueMap.get(mode).push(entry);
  }

  logger.debug(`User ${strUserId} added to Quick Match queue [mode=${mode}, learning=${targetLearningLang}]`);
  return { matched: false, entry };
}

/**
 * Search the queue for a match candidate learning the SAME language.
 */
async function findMatchCandidate(entry, queueKey, mode) {
  // Check Redis queue first
  const rawItems = await safeRedis(async (redis) => {
    return await redis.lrange(queueKey, 0, -1);
  });

  let candidates = [];

  if (rawItems && rawItems.length > 0) {
    for (const raw of rawItems) {
      try {
        candidates.push(JSON.parse(raw));
      } catch {}
    }
  } else {
    // Check in-memory queue fallback
    candidates = localQueueMap.get(mode) || [];
  }

  if (candidates.length === 0) return null;

  // Rule 1: Match users strictly based on the language they want to learn
  for (const candidate of candidates) {
    // Prevent self-matching
    if (candidate.userId === entry.userId) continue;

    // Both users want to learn the same language (or complementary)
    const matchesTargetLang = candidate.learningLanguage === entry.learningLanguage;

    if (matchesTargetLang) {
      const userProfile = await User.findById(candidate.userId).select("fullName nativeLanguage learningLanguage languageLevel profilePic");
      if (userProfile) {
        return { ...candidate, userProfile };
      }
    }
  }

  // Rule 2: Fallback — if candidate has been waiting > 5 seconds, match any available user
  const now = Date.now();
  for (const candidate of candidates) {
    if (candidate.userId === entry.userId) continue;
    if (now - candidate.joinedAt > 5000) {
      const userProfile = await User.findById(candidate.userId).select("fullName nativeLanguage learningLanguage languageLevel profilePic");
      if (userProfile) {
        return { ...candidate, userProfile };
      }
    }
  }

  return null;
}

/**
 * Remove a user from all matchmaking queues.
 */
export async function removeFromQueue(userId) {
  const strUserId = userId.toString();

  // Clear in-memory queue
  localUserMap.delete(strUserId);
  for (const [m, q] of localQueueMap.entries()) {
    localQueueMap.set(
      m,
      q.filter((item) => item.userId !== strUserId)
    );
  }

  // Clear Redis queue
  await safeRedis(async (redis) => {
    const entryStr = await redis.get(`${USER_IN_QUEUE_KEY}${strUserId}`);
    await redis.del(`${USER_IN_QUEUE_KEY}${strUserId}`);

    if (entryStr) {
      try {
        const entry = JSON.parse(entryStr);
        const queueKey = `${QUEUE_PREFIX}${entry.mode}`;
        const items = await redis.lrange(queueKey, 0, -1);
        for (const item of items) {
          const candidate = JSON.parse(item);
          if (candidate.userId === strUserId) {
            await redis.lrem(queueKey, 0, item);
          }
        }
      } catch {}
    }
  });
}
