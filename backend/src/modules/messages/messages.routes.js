import express from "express";
import { protectRoute } from "../../shared/middleware/auth.middleware.js";
import { apiLimiter } from "../../shared/middleware/rateLimit.middleware.js";
import {
  getMessages,
  postMessage,
  readMessages,
  removeMessage,
  getConversations,
} from "./messages.controller.js";

const router = express.Router();

router.use(protectRoute);
router.use(apiLimiter);

// Conversation list (sidebar)
router.get("/conversations", getConversations);

// Per-user chat
router.get("/:userId", getMessages);
router.post("/:userId", postMessage);
router.put("/:userId/read", readMessages);
router.delete("/:messageId/message", removeMessage);

export default router;
