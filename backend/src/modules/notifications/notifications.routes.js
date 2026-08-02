import express from "express";
import { protectRoute } from "../../shared/middleware/auth.middleware.js";
import { sendSuccess } from "../../shared/utils/response.js";
import {
  getNotifications,
  getUnreadCount,
  markAllAsRead,
  markOneAsRead,
  clearAllNotifications,
} from "./notifications.service.js";

const router = express.Router();
router.use(protectRoute);

router.get("/", async (req, res, next) => {
  try {
    const notifications = await getNotifications(req.user._id);
    sendSuccess(res, { notifications });
  } catch (err) {
    next(err);
  }
});

router.get("/unread-count", async (req, res, next) => {
  try {
    const count = await getUnreadCount(req.user._id);
    sendSuccess(res, { count });
  } catch (err) {
    next(err);
  }
});

router.put("/read-all", async (req, res, next) => {
  try {
    await markAllAsRead(req.user._id);
    sendSuccess(res, { message: "All notifications marked as read" });
  } catch (err) {
    next(err);
  }
});

router.put("/:id/read", async (req, res, next) => {
  try {
    await markOneAsRead(req.params.id, req.user._id);
    sendSuccess(res, { message: "Notification marked as read" });
  } catch (err) {
    next(err);
  }
});

router.delete("/", async (req, res, next) => {
  try {
    await clearAllNotifications(req.user._id);
    sendSuccess(res, { message: "Notifications cleared" });
  } catch (err) {
    next(err);
  }
});

export default router;
