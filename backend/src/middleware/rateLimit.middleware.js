import rateLimit from "express-rate-limit";
import AppError from "../utils/AppError.js";

const createLimiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res, next, options) => {
      next(new AppError(message, 429));
    },
  });

// Strict limiter for auth endpoints
export const authLimiter = createLimiter(
  15 * 60 * 1000, // 15 minutes
  20,
  "Too many authentication attempts. Please wait 15 minutes before trying again."
);

// General API limiter
export const apiLimiter = createLimiter(
  60 * 1000, // 1 minute
  120,
  "Too many requests. Please slow down."
);

// Strict limiter for friend request sends
export const friendRequestLimiter = createLimiter(
  60 * 60 * 1000, // 1 hour
  30,
  "You have sent too many friend requests. Please wait before sending more."
);
