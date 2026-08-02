import logger from "../../shared/utils/logger.js";
import User from "../../models/User.js";
import Room from "../../models/Room.js";
import RoomRequest from "../../models/RoomRequest.js";

/**
 * Socket.IO event handlers for Multi-Participant Free4Talk-Style Voice/Video Rooms.
 */
export function registerRoomSocketHandlers(io, socket) {
  const userId = socket.userId;

  // 1. Join Room Socket Channel
  socket.on("JOIN_VOICE_ROOM_SOCKET", async ({ roomId }, callback) => {
    try {
      if (!roomId) return;
      const roomChannel = `voice_room:${roomId}`;
      socket.join(roomChannel);

      const user = await User.findById(userId).select("fullName profilePic username nativeLanguage learningLanguage");

      logger.info(`User ${userId} (${user?.fullName}) joined socket room ${roomChannel}`);

      // Broadcast ROOM_JOINED & ROOM_PARTICIPANT_UPDATED to existing room members
      socket.to(roomChannel).emit("ROOM_JOINED", {
        userId,
        socketId: socket.id,
        user,
      });

      // Get list of existing sockets in the room channel
      const socketsInRoom = await io.in(roomChannel).fetchSockets();
      const existingParticipants = socketsInRoom
        .filter((s) => s.id !== socket.id)
        .map((s) => ({
          userId: s.userId,
          socketId: s.id,
        }));

      if (typeof callback === "function") {
        callback({
          success: true,
          existingParticipants,
        });
      }
    } catch (err) {
      logger.error(`Error joining room socket for user ${userId}:`, err.message);
      if (typeof callback === "function") {
        callback({ success: false, message: err.message });
      }
    }
  });

  // 2. User sends a Join Request to Room Host
  socket.on("ROOM_REQUEST_SENT", async ({ roomId }, callback) => {
    try {
      const room = await Room.findById(roomId);
      if (!room || !room.isActive) {
        if (typeof callback === "function") callback({ success: false, message: "Room no longer active" });
        return;
      }

      if (room.participants.length >= room.maxParticipants) {
        if (typeof callback === "function") callback({ success: false, message: "Room is full" });
        return;
      }

      const request = await RoomRequest.findOneAndUpdate(
        { room: roomId, user: userId },
        { status: "pending" },
        { upsert: true, new: true }
      ).populate("user", "fullName profilePic username nativeLanguage learningLanguage");

      // Notify Room Host in real-time
      io.to(`user:${room.host}`).emit("ROOM_REQUEST_SENT", {
        roomId,
        request,
      });

      if (typeof callback === "function") callback({ success: true, request });
    } catch (err) {
      if (typeof callback === "function") callback({ success: false, message: err.message });
    }
  });

  // 3. Host Accepts or Rejects Join Request
  socket.on("RESPOND_ROOM_REQUEST", async ({ requestId, action }, callback) => {
    try {
      const request = await RoomRequest.findById(requestId).populate("room");
      if (!request) return;

      const room = request.room;
      if (!room || room.host.toString() !== userId.toString()) return;

      if (action === "accepted") {
        if (room.participants.length >= room.maxParticipants) {
          request.status = "rejected";
          await request.save();
          io.to(`user:${request.user}`).emit("ROOM_REQUEST_REJECTED", { roomId: room._id, reason: "Room is full" });
          if (typeof callback === "function") callback({ success: false, message: "Room is full" });
          return;
        }

        request.status = "accepted";
        if (!room.participants.includes(request.user)) {
          room.participants.push(request.user);
          await room.save();
        }

        await room.populate("host participants", "fullName profilePic username nativeLanguage learningLanguage");

        // Notify Requesting User
        io.to(`user:${request.user}`).emit("ROOM_REQUEST_ACCEPTED", { roomId: room._id, room });

        // Notify All Room Members that participants list updated
        io.in(`voice_room:${room._id}`).emit("ROOM_PARTICIPANT_UPDATED", { participants: room.participants });
      } else {
        request.status = "rejected";
        await request.save();
        io.to(`user:${request.user}`).emit("ROOM_REQUEST_REJECTED", { roomId: room._id, reason: "Request rejected by host" });
      }

      await request.save();
      if (typeof callback === "function") callback({ success: true, action });
    } catch (err) {
      if (typeof callback === "function") callback({ success: false, message: err.message });
    }
  });

  // 4. Relay WebRTC P2P Mesh Signal
  socket.on("ROOM_WEBRTC_SIGNAL", ({ targetSocketId, signal, roomId }) => {
    if (targetSocketId) {
      io.to(targetSocketId).emit("ROOM_WEBRTC_SIGNAL", {
        senderUserId: userId,
        senderSocketId: socket.id,
        signal,
        roomId,
      });
    }
  });

  // 5. In-Room Group Text Message
  socket.on("ROOM_MESSAGE", ({ roomId, text }) => {
    if (!roomId || !text?.trim()) return;
    const roomChannel = `voice_room:${roomId}`;
    io.in(roomChannel).emit("ROOM_MESSAGE", {
      senderId: userId,
      senderName: socket.user?.fullName || "Learner",
      text: text.trim(),
      timestamp: Date.now(),
    });
  });

  // 6. Screen Share Toggles
  socket.on("ROOM_SCREEN_SHARE_STARTED", ({ roomId }) => {
    socket.to(`voice_room:${roomId}`).emit("ROOM_SCREEN_SHARE_STARTED", { userId, socketId: socket.id });
  });

  socket.on("ROOM_SCREEN_SHARE_STOPPED", ({ roomId }) => {
    socket.to(`voice_room:${roomId}`).emit("ROOM_SCREEN_SHARE_STOPPED", { userId, socketId: socket.id });
  });

  // 7. Leave Room
  socket.on("ROOM_LEFT", ({ roomId }) => {
    if (!roomId) return;
    const roomChannel = `voice_room:${roomId}`;
    socket.leave(roomChannel);
    socket.to(roomChannel).emit("ROOM_LEFT", {
      userId,
      socketId: socket.id,
    });
  });

  // 8. Host Actions: Kick / Mute / Close Room
  socket.on("ROOM_HOST_ACTION", async ({ roomId, action, targetUserId }) => {
    const room = await Room.findById(roomId);
    if (!room || room.host.toString() !== userId.toString()) return;

    const roomChannel = `voice_room:${roomId}`;

    if (action === "KICK") {
      io.in(roomChannel).emit("HOST_KICKED_USER", { targetUserId });
    } else if (action === "MUTE") {
      io.in(roomChannel).emit("HOST_MUTED_USER", { targetUserId });
    } else if (action === "END_ROOM") {
      room.isActive = false;
      await room.save();
      io.in(roomChannel).emit("ROOM_CLOSED", { roomId });
    }
  });

  // Cleanup on disconnect
  socket.on("disconnect", () => {
    for (const room of socket.rooms) {
      if (room.startsWith("voice_room:")) {
        socket.to(room).emit("ROOM_LEFT", {
          userId,
          socketId: socket.id,
        });
      }
    }
  });
}
