import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getFriendRequests, acceptFriendRequest, rejectFriendRequest, getUserFriends } from "../lib/api";
import { Link } from "react-router";
import { CheckIcon, XIcon, MessageSquareIcon, UsersIcon, BellIcon, UserCheckIcon } from "lucide-react";
import toast from "react-hot-toast";
import { useSocket } from "../contexts/SocketContext";
import { useEffect } from "react";

const FLAG_MAP = {
  english: "🇬🇧", spanish: "🇪🇸", french: "🇫🇷", german: "🇩🇪",
  japanese: "🇯🇵", chinese: "🇨🇳", korean: "🇰🇷", portuguese: "🇧🇷",
  italian: "🇮🇹", russian: "🇷🇺", arabic: "🇸🇦", hindi: "🇮🇳",
};
const getFlag = (lang) => FLAG_MAP[lang?.toLowerCase()] || "🌐";

const NotificationsPage = () => {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  const { data, isLoading } = useQuery({
    queryKey: ["friendRequests"],
    queryFn: getFriendRequests,
  });

  const { data: friends = [] } = useQuery({
    queryKey: ["friends"],
    queryFn: getUserFriends,
  });

  const { mutate: acceptReq, isPending: accepting } = useMutation({
    mutationFn: acceptFriendRequest,
    onSuccess: () => {
      toast.success("Friend request accepted! 🎉");
      queryClient.invalidateQueries({ queryKey: ["friendRequests"] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
    },
    onError: (err) => toast.error(err?.response?.data?.message || "Failed to accept"),
  });

  const { mutate: rejectReq, isPending: rejecting } = useMutation({
    mutationFn: rejectFriendRequest,
    onSuccess: () => {
      toast.success("Request rejected");
      queryClient.invalidateQueries({ queryKey: ["friendRequests"] });
    },
  });

  // Listen for real-time friend request events
  useEffect(() => {
    if (!socket) return;
    const handler = () => queryClient.invalidateQueries({ queryKey: ["friendRequests"] });
    socket.on("FRIEND_REQUEST_RECEIVED", handler);
    socket.on("FRIEND_REQUEST_ACCEPTED", handler);
    return () => {
      socket.off("FRIEND_REQUEST_RECEIVED", handler);
      socket.off("FRIEND_REQUEST_ACCEPTED", handler);
    };
  }, [socket, queryClient]);

  const incomingReqs = data?.incoming || [];
  const acceptedReqs = data?.accepted || [];

  const cardStyle = {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.07)",
  };

  return (
    <div className="min-h-screen p-6" style={{ background: "#0b0d17" }}>
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}
          >
            <BellIcon size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold" style={{ fontFamily: "'Outfit', sans-serif", color: "#f0f4ff" }}>
              Notifications
            </h1>
            <p className="text-xs" style={{ color: "rgba(240,244,255,0.4)" }}>
              Friend requests and activity updates
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <div key={i} className="h-20 rounded-2xl skeleton" />)}
          </div>
        ) : (
          <div className="space-y-8">
            {/* Incoming requests */}
            {incomingReqs.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-sm font-semibold mb-3" style={{ color: "rgba(240,244,255,0.6)" }}>
                  <UserCheckIcon size={15} />
                  Friend Requests
                  <span
                    className="w-5 h-5 rounded-full text-xs flex items-center justify-center font-bold"
                    style={{ background: "#7c3aed", color: "white" }}
                  >
                    {incomingReqs.length}
                  </span>
                </h2>
                <div className="space-y-3">
                  {incomingReqs.map((req) => (
                    <div key={req._id} className="p-4 rounded-2xl flex items-center gap-4" style={cardStyle}>
                      <div className="relative flex-shrink-0">
                        <img
                          src={req.sender.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${req.sender._id}`}
                          alt={req.sender.fullName}
                          className="w-11 h-11 rounded-xl object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm" style={{ color: "#f0f4ff" }}>{req.sender.fullName}</p>
                        {req.sender.username && (
                          <p className="text-xs" style={{ color: "rgba(240,244,255,0.4)" }}>@{req.sender.username}</p>
                        )}
                        <div className="flex gap-1.5 mt-1">
                          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(124,58,237,0.1)", color: "#a78bfa" }}>
                            {getFlag(req.sender.nativeLanguage)} {req.sender.nativeLanguage}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(8,145,178,0.1)", color: "#67e8f9" }}>
                            {getFlag(req.sender.learningLanguage)} {req.sender.learningLanguage}
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => acceptReq(req._id)}
                          disabled={accepting || rejecting}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-white transition-all duration-200"
                          style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}
                        >
                          <CheckIcon size={13} /> Accept
                        </button>
                        <button
                          onClick={() => rejectReq(req._id)}
                          disabled={accepting || rejecting}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-all duration-200"
                          style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171" }}
                        >
                          <XIcon size={13} /> Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Recent friends */}
            {friends.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-sm font-semibold mb-3" style={{ color: "rgba(240,244,255,0.6)" }}>
                  <UsersIcon size={15} /> Your Friends
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {friends.map((friend) => (
                    <Link
                      key={friend._id}
                      to={`/chat/${friend._id}`}
                      className="flex items-center gap-3 p-3 rounded-xl transition-all duration-200"
                      style={cardStyle}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = "rgba(124,58,237,0.3)";
                        e.currentTarget.style.background = "rgba(255,255,255,0.06)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = "rgba(255,255,255,0.07)";
                        e.currentTarget.style.background = "rgba(255,255,255,0.04)";
                      }}
                    >
                      <img
                        src={friend.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${friend._id}`}
                        alt={friend.fullName}
                        className="w-10 h-10 rounded-xl object-cover flex-shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate" style={{ color: "#f0f4ff" }}>{friend.fullName}</p>
                        <p className="text-xs" style={{ color: "rgba(240,244,255,0.4)" }}>
                          {getFlag(friend.nativeLanguage)} → {getFlag(friend.learningLanguage)}
                        </p>
                      </div>
                      <MessageSquareIcon size={14} style={{ color: "rgba(124,58,237,0.5)" }} className="flex-shrink-0" />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Empty */}
            {incomingReqs.length === 0 && friends.length === 0 && (
              <div className="text-center py-20">
                <BellIcon size={48} className="mx-auto mb-4 opacity-15" />
                <p className="font-semibold" style={{ color: "rgba(240,244,255,0.5)" }}>All caught up!</p>
                <p className="text-sm mt-1" style={{ color: "rgba(240,244,255,0.3)" }}>
                  No new notifications. Go discover some language partners!
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;
