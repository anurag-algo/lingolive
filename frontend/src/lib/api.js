import { axiosInstance } from "./axios";

// ─── Auth ────────────────────────────────────────────────────────────────────

export const signup = async (data) => {
  const res = await axiosInstance.post("/auth/signup", data);
  return res.data;
};

export const login = async (data) => {
  const res = await axiosInstance.post("/auth/login", data);
  return res.data;
};

export const logout = async () => {
  const res = await axiosInstance.post("/auth/logout");
  return res.data;
};

export const getAuthUser = async () => {
  try {
    const res = await axiosInstance.get("/auth/me");
    return res.data;
  } catch {
    return null;
  }
};

export const completeOnboarding = async (data) => {
  const res = await axiosInstance.post("/auth/onboarding", data);
  return res.data;
};

// ─── Users ───────────────────────────────────────────────────────────────────

export const getRecommendedUsers = async (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.nativeLanguage) params.append("nativeLanguage", filters.nativeLanguage);
  if (filters.learningLanguage) params.append("learningLanguage", filters.learningLanguage);
  if (filters.languageLevel) params.append("languageLevel", filters.languageLevel);
  if (filters.search) params.append("search", filters.search);
  if (filters.page) params.append("page", filters.page);

  const res = await axiosInstance.get(`/users?${params.toString()}`);
  return res.data;
};

export const getLeaderboard = async (limit = 10) => {
  const res = await axiosInstance.get(`/users/leaderboard?limit=${limit}`);
  return res.data.leaderboard;
};

export const getUserProfile = async (userId) => {
  const res = await axiosInstance.get(`/users/${userId}`);
  return res.data.user;
};

export const updateUserProfile = async (data) => {
  const res = await axiosInstance.put("/users/profile", data);
  return res.data.user;
};

// ─── Friends ─────────────────────────────────────────────────────────────────

export const getUserFriends = async () => {
  const res = await axiosInstance.get("/users/friends");
  return res.data.friends;
};

export const getFriendRequests = async () => {
  const res = await axiosInstance.get("/users/friend-requests");
  return res.data;
};

export const getOutgoingFriendReqs = async () => {
  const res = await axiosInstance.get("/users/friend-requests");
  return res.data.outgoing;
};

export const sendFriendRequest = async (userId, sessionId = null) => {
  const validSessionId = typeof sessionId === "string" ? sessionId : null;
  const res = await axiosInstance.post(`/users/friend-request/${userId}`, {
    sessionId: validSessionId,
  });
  return res.data.request;
};

export const acceptFriendRequest = async (requestId) => {
  const res = await axiosInstance.put(`/users/friend-request/${requestId}/accept`);
  return res.data;
};

export const rejectFriendRequest = async (requestId) => {
  const res = await axiosInstance.put(`/users/friend-request/${requestId}/reject`);
  return res.data;
};

export const cancelFriendRequest = async (requestId) => {
  const res = await axiosInstance.delete(`/users/friend-request/${requestId}`);
  return res.data;
};

export const removeFriend = async (friendId) => {
  const res = await axiosInstance.delete(`/users/friends/${friendId}`);
  return res.data;
};

export const blockUser = async (userId) => {
  const res = await axiosInstance.post(`/users/block/${userId}`);
  return res.data;
};

// ─── Messages ────────────────────────────────────────────────────────────────

export const getConversations = async () => {
  const res = await axiosInstance.get("/messages/conversations");
  return res.data.conversations;
};

export const getMessages = async (userId, page = 1) => {
  const res = await axiosInstance.get(`/messages/${userId}?page=${page}`);
  return res.data.messages;
};

export const sendMessage = async (userId, content, messageType = "text") => {
  const res = await axiosInstance.post(`/messages/${userId}`, {
    content,
    messageType,
  });
  return res.data.message;
};

export const markMessagesRead = async (userId) => {
  const res = await axiosInstance.put(`/messages/${userId}/read`);
  return res.data;
};

// ─── Notifications ───────────────────────────────────────────────────────────

export const getNotifications = async () => {
  const res = await axiosInstance.get("/notifications");
  return res.data.notifications;
};

export const getUnreadNotificationCount = async () => {
  const res = await axiosInstance.get("/notifications/unread-count");
  return res.data.count;
};

export const markAllNotificationsRead = async () => {
  const res = await axiosInstance.put("/notifications/read-all");
  return res.data;
};

export const clearNotifications = async () => {
  const res = await axiosInstance.delete("/notifications");
  return res.data;
};

// ─── Reports ─────────────────────────────────────────────────────────────────

export const sendReport = async (reportData) => {
  const res = await axiosInstance.post("/reports", reportData);
  return res.data;
};

// ─── Rooms ───────────────────────────────────────────────────────────────────

export const getVoiceRooms = async (language = "") => {
  const res = await axiosInstance.get(`/rooms${language ? `?language=${language}` : ""}`);
  return res.data.rooms;
};

export const getVoiceRoomById = async (roomId) => {
  const res = await axiosInstance.get(`/rooms/${roomId}`);
  return res.data.room;
};

export const createVoiceRoom = async (roomData) => {
  const res = await axiosInstance.post("/rooms", roomData);
  return res.data.room;
};

export const requestJoinVoiceRoom = async (roomId) => {
  const res = await axiosInstance.post(`/rooms/${roomId}/request-join`);
  return res.data;
};

export const respondJoinRequest = async (requestId, action) => {
  const res = await axiosInstance.post(`/rooms/requests/${requestId}/respond`, { action });
  return res.data;
};

export const getPendingRoomRequests = async (roomId) => {
  const res = await axiosInstance.get(`/rooms/${roomId}/pending-requests`);
  return res.data.requests;
};

export const leaveVoiceRoom = async (roomId) => {
  const res = await axiosInstance.post(`/rooms/${roomId}/leave`);
  return res.data.room;
};
