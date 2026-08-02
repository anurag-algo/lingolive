import { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import socket from "../lib/socket";
import { respondJoinRequest } from "../lib/api";
import { ClockIcon, CheckIcon, XIcon, UserPlusIcon } from "lucide-react";
import toast from "react-hot-toast";

const SocketContext = createContext({
  socket: null,
  isConnected: false,
  isOnline: () => false,
  onlineUsers: new Set(),
});

export function SocketProvider({ authUser, children }) {
  const [isConnected, setIsConnected] = useState(socket.connected);
  const [onlineUsers, setOnlineUsers] = useState(() => new Set());
  const [globalJoinRequest, setGlobalJoinRequest] = useState(null);

  // Socket Connection & Lifecycle management
  useEffect(() => {
    if (!authUser?._id) {
      if (socket.connected) {
        socket.disconnect();
      }
      setIsConnected(false);
      setOnlineUsers(new Set());
      return;
    }

    // Connect socket if not already connected
    if (!socket.connected) {
      socket.connect();
    }

    const onConnect = () => {
      setIsConnected(true);
    };

    const onDisconnect = (reason) => {
      setIsConnected(false);
    };

    const onConnectError = (error) => {
      setIsConnected(false);
      console.warn("Socket connection error:", error.message || error);
    };

    const onUserStatusUpdate = ({ userId, isOnline }) => {
      if (!userId) return;
      setOnlineUsers((prev) => {
        const strId = userId.toString();
        if (prev.has(strId) === isOnline) return prev;
        const next = new Set(prev);
        if (isOnline) {
          next.add(strId);
        } else {
          next.delete(strId);
        }
        return next;
      });
    };

    // Global listener for Room Host Join Requests
    const onRoomRequestSent = ({ roomId, request }) => {
      console.log("[Global Socket] Host received room request:", request);
      setGlobalJoinRequest({ roomId, request });
    };

    // Global listener for Real-time Friend Requests
    const onFriendRequestReceived = ({ sender }) => {
      console.log("[Global Socket] Received friend request from:", sender);
      toast((t) => (
        <div className="flex items-center gap-3">
          <img
            src={sender?.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${sender?._id}`}
            alt="Sender"
            className="w-8 h-8 rounded-full object-cover border border-purple-500/30"
          />
          <div>
            <p className="text-xs font-bold text-white flex items-center gap-1">
              <UserPlusIcon size={12} className="text-purple-400" /> Friend Request!
            </p>
            <p className="text-[11px] text-slate-300">
              {sender?.fullName || "A learner"} sent you a friend request.
            </p>
          </div>
        </div>
      ), { duration: 5000 });
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("USER_STATUS_UPDATE", onUserStatusUpdate);
    socket.on("ROOM_REQUEST_SENT", onRoomRequestSent);
    socket.on("FRIEND_REQUEST_RECEIVED", onFriendRequestReceived);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("USER_STATUS_UPDATE", onUserStatusUpdate);
      socket.off("ROOM_REQUEST_SENT", onRoomRequestSent);
      socket.off("FRIEND_REQUEST_RECEIVED", onFriendRequestReceived);
    };
  }, [authUser?._id]);

  // Host Action: Respond to Join Request
  const handleHostAction = async (action) => {
    if (!globalJoinRequest) return;
    const { request } = globalJoinRequest;
    try {
      await respondJoinRequest(request._id, action);
      socket.emit("RESPOND_ROOM_REQUEST", { requestId: request._id, action });
      toast.success(`Request ${action}!`);
      setGlobalJoinRequest(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to respond");
      setGlobalJoinRequest(null);
    }
  };

  // Memoized helper function to check if a user is online
  const isOnline = useCallback(
    (userId) => {
      if (!userId) return false;
      return onlineUsers.has(userId.toString());
    },
    [onlineUsers]
  );

  const contextValue = useMemo(
    () => ({
      socket,
      isConnected,
      isOnline,
      onlineUsers,
    }),
    [isConnected, isOnline, onlineUsers]
  );

  return (
    <SocketContext.Provider value={contextValue}>
      {children}

      {/* Global Interactive Host Join-Request Popup Modal */}
      {globalJoinRequest && (
        <div className="fixed top-5 right-5 z-[9999] w-full max-w-sm p-4 rounded-2xl glass-dark border border-purple-500/40 shadow-2xl animate-bounce-short" style={{ background: "rgba(17,19,32,0.98)", backdropFilter: "blur(20px)" }}>
          <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <ClockIcon size={14} className="text-purple-400" /> Room Join Request
              </h4>
            </div>
            <button onClick={() => setGlobalJoinRequest(null)} className="text-slate-400 hover:text-white p-1">
              <XIcon size={14} />
            </button>
          </div>

          <div className="flex items-center gap-3 mb-4">
            <img
              src={globalJoinRequest.request.user?.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${globalJoinRequest.request.user?._id}`}
              alt="User"
              className="w-10 h-10 rounded-xl object-cover border border-purple-500/30"
            />
            <div>
              <p className="text-xs font-bold text-white">{globalJoinRequest.request.user?.fullName || "A learner"}</p>
              <p className="text-[11px] text-slate-400">Wants to join your room</p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => handleHostAction("rejected")}
              className="flex-1 py-2 rounded-xl text-xs font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 transition-all"
            >
              Reject
            </button>
            <button
              onClick={() => handleHostAction("accepted")}
              className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-cyan-600 hover:opacity-90 transition-all flex items-center justify-center gap-1 shadow-lg shadow-purple-600/30"
            >
              <CheckIcon size={14} /> Accept
            </button>
          </div>
        </div>
      )}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error("useSocket must be used within SocketProvider");
  }
  return ctx;
}

export default SocketContext;
