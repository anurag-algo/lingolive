import express from "express";
import { protectRoute } from "../../shared/middleware/auth.middleware.js";
import { apiLimiter, friendRequestLimiter } from "../../shared/middleware/rateLimit.middleware.js";
import { validate } from "../auth/auth.validation.js";
import { updateProfileSchema } from "./users.validation.js";
import {
  getRecommendedUsers,
  getLeaderboardController,
  getUserProfile,
  updateProfile,
  getMyFriends,
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelFriendRequest,
  removeFriend,
  blockUser,
  getFriendRequests,
} from "./users.controller.js";

const router = express.Router();

// All routes require authentication
router.use(protectRoute);
router.use(apiLimiter);

// Discovery & Leaderboard
router.get("/", getRecommendedUsers);
router.get("/leaderboard", getLeaderboardController);
router.get("/friends", getMyFriends);
router.get("/friend-requests", getFriendRequests);
router.get("/:id", getUserProfile);

// Profile
router.put("/profile", validate(updateProfileSchema), updateProfile);

// Friend request actions
router.post("/friend-request/:id", friendRequestLimiter, sendFriendRequest);
router.put("/friend-request/:id/accept", acceptFriendRequest);
router.put("/friend-request/:id/reject", rejectFriendRequest);
router.delete("/friend-request/:id", cancelFriendRequest);

// Friend management
router.delete("/friends/:id", removeFriend);
router.post("/block/:id", blockUser);

export default router;
