import Room from "../../models/Room.js";
import RoomRequest from "../../models/RoomRequest.js";
import AppError from "../../shared/utils/AppError.js";

// Track 10-minute destruction timers for empty rooms: roomId -> Timeout
const emptyRoomCleanupTimers = new Map();
const TEN_MINUTES_MS = 10 * 60 * 1000;

export function cancelEmptyRoomTimer(roomId) {
  if (!roomId) return;
  const strId = roomId.toString();
  if (emptyRoomCleanupTimers.has(strId)) {
    clearTimeout(emptyRoomCleanupTimers.get(strId));
    emptyRoomCleanupTimers.delete(strId);
  }
}

export function scheduleEmptyRoomAutoDestroy(roomId) {
  if (!roomId) return;
  const strId = roomId.toString();
  cancelEmptyRoomTimer(strId);

  const timer = setTimeout(async () => {
    try {
      const room = await Room.findById(strId);
      if (room && room.isActive && room.participants.length === 0) {
        room.isActive = false;
        await room.save();
      }
    } catch (e) {
      console.error(`Error auto-destroying empty room ${strId}:`, e);
    } finally {
      emptyRoomCleanupTimers.delete(strId);
    }
  }, TEN_MINUTES_MS);

  emptyRoomCleanupTimers.set(strId, timer);
}

export async function createRoom(hostId, roomData) {
  const { name, description, topic, language, maxParticipants, roomType } = roomData;

  const room = await Room.create({
    name,
    description: description || "",
    topic: topic || "Open Practice Session",
    language: (language || "english").toLowerCase(),
    host: hostId,
    participants: [hostId],
    maxParticipants: Math.min(Math.max(Number(maxParticipants) || 4, 2), 5),
    roomType: roomType || "video",
  });

  await room.populate("host participants", "fullName profilePic username nativeLanguage learningLanguage");
  return room;
}

export async function getActiveRooms(filters = {}) {
  const query = { isActive: true };

  if (filters.language) {
    query.language = filters.language.toLowerCase();
  }

  return Room.find(query)
    .populate("host participants", "fullName profilePic username nativeLanguage learningLanguage")
    .sort({ createdAt: -1 })
    .limit(50);
}

export async function getRoomById(roomId) {
  const room = await Room.findById(roomId).populate(
    "host participants",
    "fullName profilePic username nativeLanguage learningLanguage"
  );
  if (!room || !room.isActive) {
    throw new AppError("Room not found or no longer active.", 404);
  }
  return room;
}

export async function requestJoinRoom(roomId, userId) {
  const room = await Room.findById(roomId);
  if (!room || !room.isActive) {
    throw new AppError("Room not found or no longer active.", 404);
  }

  if (room.participants.length >= room.maxParticipants) {
    throw new AppError("Room is full.", 400);
  }

  // Participant joining cancels empty room destruction timer
  cancelEmptyRoomTimer(roomId);

  // Host or existing participant joins immediately
  if (room.participants.includes(userId)) {
    await room.populate("host participants", "fullName profilePic username nativeLanguage learningLanguage");
    return { isParticipant: true, room };
  }

  // Create or update Join Request
  const request = await RoomRequest.findOneAndUpdate(
    { room: roomId, user: userId },
    { status: "pending" },
    { upsert: true, new: true }
  ).populate("user", "fullName profilePic username nativeLanguage learningLanguage");

  return { isParticipant: false, request, hostId: room.host };
}

export async function respondJoinRequest(requestId, hostId, action) {
  const request = await RoomRequest.findById(requestId).populate("room");
  if (!request) throw new AppError("Join request not found.", 404);

  const room = request.room;
  if (!room || room.host.toString() !== hostId.toString()) {
    throw new AppError("Unauthorized — only room host can respond to join requests.", 403);
  }

  if (action === "accepted") {
    if (room.participants.length >= room.maxParticipants) {
      request.status = "rejected";
      await request.save();
      throw new AppError("Cannot accept — room is full.", 400);
    }

    request.status = "accepted";
    if (!room.participants.includes(request.user)) {
      room.participants.push(request.user);
      await room.save();
    }
    cancelEmptyRoomTimer(room._id);
  } else {
    request.status = "rejected";
  }

  await request.save();
  await room.populate("host participants", "fullName profilePic username nativeLanguage learningLanguage");

  return { request, room };
}

export async function getPendingRequests(roomId, hostId) {
  const room = await Room.findById(roomId);
  if (!room || room.host.toString() !== hostId.toString()) {
    throw new AppError("Unauthorized.", 403);
  }

  return RoomRequest.find({ room: roomId, status: "pending" }).populate(
    "user",
    "fullName profilePic username nativeLanguage learningLanguage"
  );
}

export async function leaveRoom(roomId, userId) {
  const room = await Room.findById(roomId);
  if (!room) return null;

  room.participants = room.participants.filter(
    (p) => p.toString() !== userId.toString()
  );

  // If room becomes empty, schedule 10-minute auto-destruction timer
  if (room.participants.length === 0) {
    scheduleEmptyRoomAutoDestroy(roomId);
  }

  // If host leaves, deactivate room immediately
  if (room.host.toString() === userId.toString()) {
    room.isActive = false;
    cancelEmptyRoomTimer(roomId);
  }

  await room.save();
  return room;
}
