import { sendSuccess, sendCreated } from "../../shared/utils/response.js";
import {
  createRoom,
  getActiveRooms,
  getRoomById,
  requestJoinRoom,
  respondJoinRequest,
  getPendingRequests,
  leaveRoom,
} from "./rooms.service.js";

export async function postCreateRoom(req, res, next) {
  try {
    const room = await createRoom(req.user._id, req.body);
    sendCreated(res, { room });
  } catch (err) {
    next(err);
  }
}

export async function getRooms(req, res, next) {
  try {
    const rooms = await getActiveRooms(req.query);
    sendSuccess(res, { rooms });
  } catch (err) {
    next(err);
  }
}

export async function getSingleRoom(req, res, next) {
  try {
    const room = await getRoomById(req.params.id);
    sendSuccess(res, { room });
  } catch (err) {
    next(err);
  }
}

export async function postRequestJoinRoom(req, res, next) {
  try {
    const result = await requestJoinRoom(req.params.id, req.user._id);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function postRespondJoinRequest(req, res, next) {
  try {
    const { action } = req.body; // "accepted" | "rejected"
    const result = await respondJoinRequest(req.params.requestId, req.user._id, action);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getPendingRoomRequests(req, res, next) {
  try {
    const requests = await getPendingRequests(req.params.id, req.user._id);
    sendSuccess(res, { requests });
  } catch (err) {
    next(err);
  }
}

export async function postLeaveRoom(req, res, next) {
  try {
    const room = await leaveRoom(req.params.id, req.user._id);
    sendSuccess(res, { room });
  } catch (err) {
    next(err);
  }
}
