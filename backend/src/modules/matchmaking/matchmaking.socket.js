import { joinQueue, removeFromQueue } from "./matchmaking.service.js";
import logger from "../../shared/utils/logger.js";

/**
 * Register Socket.IO event handlers for Quick Match.
 */
export function registerMatchmakingHandlers(io, socket) {
  const userId = socket.userId;

  // Client requests to join Quick Match queue
  socket.on("JOIN_MATCHMAKING", async (options = {}, callback) => {
    try {
      logger.debug(`User ${userId} requested JOIN_MATCHMAKING`, options);

      const result = await joinQueue(userId, socket.id, options);

      if (result.matched) {
        const { sessionId, peer1, peer2 } = result;

        const payloadPeer1 = {
          sessionId,
          role: peer1.role,
          partner: peer2.user,
        };

        const payloadPeer2 = {
          sessionId,
          role: peer2.role,
          partner: peer1.user,
        };

        // Emit to Peer 1 (via socket ID and user room)
        io.to(peer1.socketId).emit("MATCH_FOUND", payloadPeer1);
        io.to(`user:${peer1.userId}`).emit("MATCH_FOUND", payloadPeer1);

        // Emit to Peer 2 (via socket ID and user room)
        io.to(peer2.socketId).emit("MATCH_FOUND", payloadPeer2);
        io.to(`user:${peer2.userId}`).emit("MATCH_FOUND", payloadPeer2);

        if (typeof callback === "function") {
          callback({ success: true, matched: true, sessionId });
        }
      } else {
        // User placed in queue
        if (typeof callback === "function") {
          callback({ success: true, matched: false, message: "Added to queue" });
        }
      }
    } catch (error) {
      logger.error(`JOIN_MATCHMAKING error for user ${userId}:`, error.message);
      if (typeof callback === "function") {
        callback({ success: false, message: error.message });
      }
    }
  });

  // Client cancels queue search
  socket.on("LEAVE_MATCHMAKING", async (callback) => {
    try {
      await removeFromQueue(userId);
      logger.debug(`User ${userId} left matchmaking queue`);
      if (typeof callback === "function") {
        callback({ success: true });
      }
    } catch (error) {
      if (typeof callback === "function") {
        callback({ success: false, message: error.message });
      }
    }
  });

  // Cleanup on socket disconnect
  socket.on("disconnect", async () => {
    await removeFromQueue(userId);
  });
}
