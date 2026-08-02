import { Router } from "express";
import { protectRoute } from "../../shared/middleware/auth.middleware.js";
import {
  postCreateRoom,
  getRooms,
  getSingleRoom,
  postRequestJoinRoom,
  postRespondJoinRequest,
  getPendingRoomRequests,
  postLeaveRoom,
} from "./rooms.controller.js";

const router = Router();

router.use(protectRoute);

router.post("/", postCreateRoom);
router.get("/", getRooms);
router.get("/:id", getSingleRoom);
router.post("/:id/request-join", postRequestJoinRoom);
router.get("/:id/pending-requests", getPendingRoomRequests);
router.post("/requests/:requestId/respond", postRespondJoinRequest);
router.post("/:id/leave", postLeaveRoom);

export default router;
