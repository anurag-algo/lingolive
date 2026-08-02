import User from "../../models/User.js";
import FriendRequest from "../../models/FriendRequest.js";
import AppError from "../../shared/utils/AppError.js";
import { emitToUser } from "../../shared/lib/socket.js";
import Notification from "../../models/Notification.js";

// ─── User Queries ────────────────────────────────────────────────────────────

export async function getRecommendedUsers(currentUser) {
  const blocked = currentUser.blockedUsers || [];

  return User.find({
    $and: [
      { _id: { $ne: currentUser._id } },
      { _id: { $nin: currentUser.friends } },
      { _id: { $nin: blocked } },
      { blockedUsers: { $nin: [currentUser._id] } },
      { isOnboarded: true },
    ],
  }).select("-password").limit(50);
}

export async function getUserById(userId) {
  const user = await User.findById(userId).select("-password -blockedUsers");
  if (!user) throw new AppError("User not found.", 404);
  return user;
}

export async function updateUserProfile(userId, profileData) {
  const { username } = profileData;

  if (username) {
    const taken = await User.findOne({ username, _id: { $ne: userId } });
    if (taken) throw new AppError("Username is already taken.", 400);
  }

  const updated = await User.findByIdAndUpdate(
    userId,
    profileData,
    { new: true, runValidators: true }
  ).select("-password");

  if (!updated) throw new AppError("User not found.", 404);
  return updated;
}

// ─── Friends ─────────────────────────────────────────────────────────────────

export async function getFriendsList(userId) {
  const user = await User.findById(userId)
    .select("friends")
    .populate("friends", "fullName profilePic nativeLanguage learningLanguage isOnline lastSeen username");

  return user?.friends || [];
}

export async function sendFriendRequest(senderId, recipientId, sessionId = null) {
  const validSessionId = typeof sessionId === "string" ? sessionId : null;
  if (senderId.toString() === recipientId.toString()) {
    throw new AppError("You cannot send a friend request to yourself.", 400);
  }

  const recipient = await User.findById(recipientId);
  if (!recipient) throw new AppError("User not found.", 404);

  // Check if blocked
  if (recipient.isBlockedBy && recipient.isBlockedBy(senderId)) {
    throw new AppError("Unable to send request to this user.", 403);
  }

  if (recipient.isFriendWith && recipient.isFriendWith(senderId)) {
    throw new AppError("You are already friends with this user.", 400);
  }

  const existing = await FriendRequest.findOne({
    $or: [
      { sender: senderId, recipient: recipientId },
      { sender: recipientId, recipient: senderId },
    ],
  });

  if (existing) {
    if (existing.status === "pending") {
      throw new AppError("A friend request already exists between you and this user.", 400);
    }
    if (existing.status === "accepted") {
      throw new AppError("You are already friends with this user.", 400);
    }
    // Delete stale rejected request to prevent E11000 duplicate key conflicts
    await FriendRequest.deleteOne({ _id: existing._id });
  }

  const request = await FriendRequest.create({
    sender: senderId,
    recipient: recipientId,
    ...(sessionId && { sessionId }),
  });

  // Create a persistent notification
  const notification = await Notification.create({
    recipient: recipientId,
    sender: senderId,
    type: "FRIEND_REQUEST",
    data: { requestId: request._id },
  });

  // Emit real-time event to recipient if online
  const sender = await User.findById(senderId).select("fullName profilePic");
  emitToUser(recipientId.toString(), "FRIEND_REQUEST_RECEIVED", {
    notification,
    sender,
    requestId: request._id,
  });

  return request;
}

export async function acceptFriendRequest(requestId, currentUserId) {
  const request = await FriendRequest.findById(requestId);
  if (!request) throw new AppError("Friend request not found.", 404);

  if (request.recipient.toString() !== currentUserId.toString()) {
    throw new AppError("You are not authorized to accept this request.", 403);
  }

  if (request.status !== "pending") {
    throw new AppError("This request has already been handled.", 400);
  }

  request.status = "accepted";
  await request.save();

  // Mutual friendship
  await User.findByIdAndUpdate(request.sender, {
    $addToSet: { friends: request.recipient },
  });
  await User.findByIdAndUpdate(request.recipient, {
    $addToSet: { friends: request.sender },
  });

  // Notify sender
  await Notification.create({
    recipient: request.sender,
    sender: request.recipient,
    type: "FRIEND_ACCEPTED",
    data: { requestId: request._id },
  });

  const accepter = await User.findById(currentUserId).select("fullName profilePic");
  emitToUser(request.sender.toString(), "FRIEND_REQUEST_ACCEPTED", {
    accepter,
    conversationId: [request.sender, request.recipient].sort().join("_"),
  });

  return request;
}

export async function rejectFriendRequest(requestId, currentUserId) {
  const request = await FriendRequest.findById(requestId);
  if (!request) throw new AppError("Friend request not found.", 404);

  if (request.recipient.toString() !== currentUserId.toString()) {
    throw new AppError("You are not authorized to reject this request.", 403);
  }

  request.status = "rejected";
  await request.save();
  return { message: "Friend request rejected." };
}

export async function cancelFriendRequest(requestId, currentUserId) {
  const request = await FriendRequest.findOneAndDelete({
    _id: requestId,
    sender: currentUserId,
    status: "pending",
  });

  if (!request) throw new AppError("Friend request not found.", 404);
  return { message: "Friend request cancelled." };
}

export async function removeFriend(userId, friendId) {
  await User.findByIdAndUpdate(userId, { $pull: { friends: friendId } });
  await User.findByIdAndUpdate(friendId, { $pull: { friends: userId } });
  return { message: "Friend removed." };
}

export async function blockUser(userId, targetId) {
  if (userId.toString() === targetId.toString()) {
    throw new AppError("You cannot block yourself.", 400);
  }

  await User.findByIdAndUpdate(userId, {
    $addToSet: { blockedUsers: targetId },
    $pull: { friends: targetId },
  });
  await User.findByIdAndUpdate(targetId, {
    $pull: { friends: userId },
  });

  // Cancel any pending requests
  await FriendRequest.deleteMany({
    $or: [
      { sender: userId, recipient: targetId },
      { sender: targetId, recipient: userId },
    ],
  });

  return { message: "User blocked." };
}

export async function getFriendRequests(userId) {
  const [incoming, outgoing] = await Promise.all([
    FriendRequest.find({ recipient: userId, status: "pending" })
      .populate("sender", "fullName profilePic nativeLanguage learningLanguage username"),
    FriendRequest.find({ sender: userId, status: "pending" })
      .populate("recipient", "fullName profilePic nativeLanguage learningLanguage username"),
  ]);

  const accepted = await FriendRequest.find({
    sender: userId,
    status: "accepted",
  }).populate("recipient", "fullName profilePic");

  return { incoming, outgoing, accepted };
}
