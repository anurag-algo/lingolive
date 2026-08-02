import * as friendsService from "../friends/friends.service.js";
import * as usersService from "./users.service.js";
import { getLeaderboard } from "./gamification.service.js";
import { sendSuccess, sendCreated } from "../../shared/utils/response.js";

// ─── Users ───────────────────────────────────────────────────────────────────

export async function getRecommendedUsers(req, res, next) {
  try {
    const result = await usersService.getRecommendedUsers(req.user, req.query);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getLeaderboardController(req, res, next) {
  try {
    const leaderboard = await getLeaderboard(req.query.limit ? parseInt(req.query.limit) : 10);
    sendSuccess(res, { leaderboard });
  } catch (err) {
    next(err);
  }
}

export async function getUserProfile(req, res, next) {
  try {
    const user = await usersService.getUserById(req.params.id);
    sendSuccess(res, { user });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const user = await usersService.updateUserProfile(req.user._id, req.body);
    sendSuccess(res, { user });
  } catch (err) {
    next(err);
  }
}

// ─── Friends ─────────────────────────────────────────────────────────────────

export async function getMyFriends(req, res, next) {
  try {
    const friends = await friendsService.getFriendsList(req.user._id);
    sendSuccess(res, { friends });
  } catch (err) {
    next(err);
  }
}

export async function sendFriendRequest(req, res, next) {
  try {
    const rawSessionId = req.body?.sessionId;
    const sessionId = typeof rawSessionId === "string" ? rawSessionId : null;
    const request = await friendsService.sendFriendRequest(
      req.user._id,
      req.params.id,
      sessionId
    );
    sendCreated(res, { request });
  } catch (err) {
    next(err);
  }
}

export async function acceptFriendRequest(req, res, next) {
  try {
    const result = await friendsService.acceptFriendRequest(
      req.params.id,
      req.user._id
    );
    sendSuccess(res, { message: "Friend request accepted", result });
  } catch (err) {
    next(err);
  }
}

export async function rejectFriendRequest(req, res, next) {
  try {
    const result = await friendsService.rejectFriendRequest(
      req.params.id,
      req.user._id
    );
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function cancelFriendRequest(req, res, next) {
  try {
    const result = await friendsService.cancelFriendRequest(
      req.params.id,
      req.user._id
    );
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function removeFriend(req, res, next) {
  try {
    const result = await friendsService.removeFriend(
      req.user._id,
      req.params.id
    );
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function blockUser(req, res, next) {
  try {
    const result = await friendsService.blockUser(req.user._id, req.params.id);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getFriendRequests(req, res, next) {
  try {
    const data = await friendsService.getFriendRequests(req.user._id);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}
