import {
  getConversationMessages,
  sendMessage,
  markMessagesAsRead,
  deleteMessage,
  getConversationList,
  buildConversationId,
} from "./messages.service.js";
import { sendSuccess, sendCreated } from "../../shared/utils/response.js";
import { emitToUser } from "../../shared/lib/socket.js";

export async function getMessages(req, res, next) {
  try {
    const page = parseInt(req.query.page) || 1;
    const messages = await getConversationMessages(
      req.user._id,
      req.params.userId,
      page
    );
    sendSuccess(res, { messages, page });
  } catch (err) {
    next(err);
  }
}

export async function postMessage(req, res, next) {
  try {
    const { content, messageType } = req.body;
    const message = await sendMessage(
      req.user._id,
      req.params.userId,
      content,
      messageType
    );

    // Deliver message in real-time to recipient
    emitToUser(req.params.userId, "NEW_MESSAGE", { message });

    sendCreated(res, { message });
  } catch (err) {
    next(err);
  }
}

export async function readMessages(req, res, next) {
  try {
    await markMessagesAsRead(req.user._id, req.params.userId);
    // Notify sender their messages were read
    emitToUser(req.params.userId, "MESSAGES_READ", {
      conversationId: buildConversationId(req.user._id, req.params.userId),
      readBy: req.user._id,
    });
    sendSuccess(res, { message: "Messages marked as read" });
  } catch (err) {
    next(err);
  }
}

export async function removeMessage(req, res, next) {
  try {
    const message = await deleteMessage(req.params.messageId, req.user._id);
    // Notify the other user
    emitToUser(message.receiver.toString(), "MESSAGE_DELETED", {
      messageId: message._id,
      conversationId: message.conversationId,
    });
    sendSuccess(res, { message });
  } catch (err) {
    next(err);
  }
}

export async function getConversations(req, res, next) {
  try {
    const conversations = await getConversationList(req.user._id);
    sendSuccess(res, { conversations });
  } catch (err) {
    next(err);
  }
}
