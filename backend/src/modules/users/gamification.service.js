import User from "../../models/User.js";
import logger from "../../shared/utils/logger.js";

/**
 * Awards XP to a user and updates their daily streak.
 */
export async function awardXP(userId, amount, reason = "PRACTICE") {
  const user = await User.findById(userId);
  if (!user) return null;

  const now = new Date();
  const lastActive = user.lastActiveDate ? new Date(user.lastActiveDate) : null;

  let newStreak = user.streak || 0;

  if (lastActive) {
    const isSameDay = lastActive.toDateString() === now.toDateString();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = lastActive.toDateString() === yesterday.toDateString();

    if (!isSameDay) {
      if (isYesterday) {
        newStreak += 1;
      } else {
        newStreak = 1; // Reset streak if missed a day
      }
    }
  } else {
    newStreak = 1;
  }

  user.xp = (user.xp || 0) + amount;
  user.streak = newStreak;
  user.lastActiveDate = now;

  await user.save();
  logger.info(`User ${userId} awarded ${amount} XP for ${reason}. Total XP: ${user.xp}, Streak: ${user.streak}`);
  return user;
}

/**
 * Fetches global XP leaderboard.
 */
export async function getLeaderboard(limit = 10) {
  return User.find({ isOnboarded: true })
    .select("fullName username profilePic xp streak nativeLanguage learningLanguage")
    .sort({ xp: -1 })
    .limit(limit);
}
