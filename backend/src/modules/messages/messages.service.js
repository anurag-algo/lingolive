import Message from "../../models/Message.js";
import User from "../../models/User.js";
import AppError from "../../shared/utils/AppError.js";

/**
 * Build a deterministic conversation ID from two user IDs.
 * Sorting ensures both users get the same ID regardless of who initiates.
 */
export function buildConversationId(userId1, userId2) {
  return [userId1.toString(), userId2.toString()].sort().join("_");
}

/**
 * Verify two users are friends before allowing chat.
 */
async function assertFriendship(senderId, receiverId) {
  const sender = await User.findById(senderId).select("friends");
  if (!sender?.isFriendWith?.(receiverId) && !sender?.friends?.some(
    (f) => f.toString() === receiverId.toString()
  )) {
    throw new AppError("You can only chat with your friends.", 403);
  }
}

export async function getConversationMessages(userId, partnerId, page = 1, limit = 40) {
  await assertFriendship(userId, partnerId);
  const conversationId = buildConversationId(userId, partnerId);
  const skip = (page - 1) * limit;

  const messages = await Message.find({ conversationId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate("sender", "fullName profilePic username");

  return messages.reverse(); // Return in chronological order
}

export async function sendMessage(senderId, receiverId, content, messageType = "text") {
  await assertFriendship(senderId, receiverId);

  const conversationId = buildConversationId(senderId, receiverId);

  const message = await Message.create({
    conversationId,
    sender: senderId,
    receiver: receiverId,
    content: content.trim(),
    messageType,
  });

  await message.populate("sender", "fullName profilePic username");
  return message;
}

export async function markMessagesAsRead(userId, partnerId) {
  const conversationId = buildConversationId(userId, partnerId);
  await Message.updateMany(
    {
      conversationId,
      receiver: userId,
      readAt: null,
    },
    { readAt: new Date() }
  );
}

export async function deleteMessage(messageId, userId) {
  const message = await Message.findById(messageId);
  if (!message) throw new AppError("Message not found.", 404);

  if (message.sender.toString() !== userId.toString()) {
    throw new AppError("You can only delete your own messages.", 403);
  }

  message.isDeleted = true;
  message.content = "This message was deleted";
  await message.save();
  return message;
}

/**
 * Get list of conversations (for sidebar).
 * Returns the latest message for each conversation the user is in.
 */
export async function getConversationList(userId) {
  const user = await User.findById(userId)
    .select("friends")
    .populate("friends", "fullName profilePic username isOnline lastSeen");

  if (!user?.friends?.length) return [];

  const conversations = await Promise.all(
    user.friends.map(async (friend) => {
      const conversationId = buildConversationId(userId, friend._id);
      const lastMessage = await Message.findOne({ conversationId })
        .sort({ createdAt: -1 })
        .select("content createdAt sender messageType isDeleted");

      const unreadCount = await Message.countDocuments({
        conversationId,
        receiver: userId,
        readAt: null,
      });

      return {
        friend,
        conversationId,
        lastMessage,
        unreadCount,
      };
    })
  );

  // Sort by latest message
  return conversations.sort((a, b) => {
    const aTime = a.lastMessage?.createdAt || 0;
    const bTime = b.lastMessage?.createdAt || 0;
    return new Date(bTime) - new Date(aTime);
  });
}
