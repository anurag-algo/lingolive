import Notification from "../../models/Notification.js";

export async function getNotifications(userId) {
  return Notification.find({ recipient: userId })
    .populate("sender", "fullName profilePic username")
    .sort({ createdAt: -1 })
    .limit(50);
}

export async function getUnreadCount(userId) {
  return Notification.countDocuments({ recipient: userId, isRead: false });
}

export async function markAllAsRead(userId) {
  await Notification.updateMany(
    { recipient: userId, isRead: false },
    { isRead: true }
  );
}

export async function markOneAsRead(notificationId, userId) {
  await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: userId },
    { isRead: true }
  );
}

export async function clearAllNotifications(userId) {
  await Notification.deleteMany({ recipient: userId });
}
