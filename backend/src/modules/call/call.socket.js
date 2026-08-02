import logger from "../../shared/utils/logger.js";
import User from "../../models/User.js";

// Track active call sessions in memory: sessionId -> Array of { userId, socketId, user }
const activeCallSessions = new Map();

/**
 * Socket.IO event handlers for 1-on-1 WebRTC Video Calls.
 */
export function registerCallHandlers(io, socket) {
  const userId = socket.userId;

  // Join a 1-on-1 call session room
  socket.on("JOIN_CALL_SESSION", async ({ sessionId }, callback) => {
    try {
      if (!sessionId) return;
      const sessionChannel = `call_session:${sessionId}`;
      socket.join(sessionChannel);

      const user = await User.findById(userId).select("fullName profilePic nativeLanguage learningLanguage");

      logger.info(`User ${userId} (${user?.fullName}) joined call session ${sessionId}`);

      // Track session members
      if (!activeCallSessions.has(sessionId)) {
        activeCallSessions.set(sessionId, []);
      }
      const sessionMembers = activeCallSessions.get(sessionId);
      const existingMemberIndex = sessionMembers.findIndex((m) => m.userId.toString() === userId.toString());
      if (existingMemberIndex === -1) {
        sessionMembers.push({ userId, socketId: socket.id, user });
      } else {
        sessionMembers[existingMemberIndex] = { userId, socketId: socket.id, user };
      }

      const isInitiator = sessionMembers[0].userId.toString() === userId.toString();
      const partnerMember = sessionMembers.find((m) => m.userId.toString() !== userId.toString());

      // If partner is already in session room, notify initiator to trigger WebRTC offer
      if (partnerMember) {
        socket.to(sessionChannel).emit("PARTNER_JOINED_SESSION", {
          userId,
          socketId: socket.id,
          user,
          readyToOffer: true,
        });
      }

      if (typeof callback === "function") {
        callback({
          success: true,
          socketId: socket.id,
          role: isInitiator ? "initiator" : "receiver",
          partner: partnerMember?.user || null,
          isPartnerConnected: Boolean(partnerMember),
        });
      }
    } catch (err) {
      logger.error(`Error joining call session ${sessionId}:`, err.message);
      if (typeof callback === "function") {
        callback({ success: false, message: err.message });
      }
    }
  });

  // Relay WebRTC offer / answer / ICE candidate signals
  socket.on("WEBRTC_SIGNAL", ({ targetSocketId, targetUserId, signal, sessionId }) => {
    const sessionChannel = `call_session:${sessionId}`;
    logger.debug(`[WebRTC Signal] From user ${userId} in session ${sessionId} (signal type: ${signal?.sdp?.type || "candidate"})`);

    if (targetSocketId) {
      io.to(targetSocketId).emit("WEBRTC_SIGNAL", {
        senderUserId: userId,
        senderSocketId: socket.id,
        signal,
        sessionId,
      });
    } else if (targetUserId) {
      io.to(`user:${targetUserId}`).emit("WEBRTC_SIGNAL", {
        senderUserId: userId,
        senderSocketId: socket.id,
        signal,
        sessionId,
      });
    } else if (sessionId) {
      socket.to(sessionChannel).emit("WEBRTC_SIGNAL", {
        senderUserId: userId,
        senderSocketId: socket.id,
        signal,
        sessionId,
      });
    }
  });

  // Relay media state toggles (mic muted, camera off)
  socket.on("TOGGLE_MEDIA_STATE", ({ targetUserId, sessionId, isMuted, isVideoOff }) => {
    const payload = { userId, isMuted, isVideoOff };
    if (sessionId) {
      socket.to(`call_session:${sessionId}`).emit("PARTNER_MEDIA_STATE_CHANGED", payload);
    } else if (targetUserId) {
      io.to(`user:${targetUserId}`).emit("PARTNER_MEDIA_STATE_CHANGED", payload);
    }
  });

  // Relay in-call text message
  socket.on("IN_CALL_MESSAGE", ({ targetUserId, sessionId, text, timestamp }) => {
    const payload = { senderId: userId, text, timestamp: timestamp || Date.now() };
    if (sessionId) {
      socket.to(`call_session:${sessionId}`).emit("IN_CALL_MESSAGE", payload);
    } else if (targetUserId) {
      io.to(`user:${targetUserId}`).emit("IN_CALL_MESSAGE", payload);
    }
  });

  // Notify end of call
  socket.on("LEAVE_CALL", ({ targetUserId, sessionId }) => {
    logger.info(`User ${userId} left call session ${sessionId}`);
    const payload = { userId, sessionId };
    if (sessionId) {
      socket.to(`call_session:${sessionId}`).emit("PARTNER_LEFT_CALL", payload);
      socket.leave(`call_session:${sessionId}`);
      activeCallSessions.delete(sessionId);
    } else if (targetUserId) {
      io.to(`user:${targetUserId}`).emit("PARTNER_LEFT_CALL", payload);
    }
  });

  socket.on("disconnect", () => {
    for (const [sessionId, members] of activeCallSessions.entries()) {
      const remainingMembers = members.filter((m) => m.socketId !== socket.id);
      if (remainingMembers.length === 0) {
        activeCallSessions.delete(sessionId);
      } else {
        activeCallSessions.set(sessionId, remainingMembers);
        socket.to(`call_session:${sessionId}`).emit("PARTNER_LEFT_CALL", { userId, sessionId });
      }
    }
  });
}
