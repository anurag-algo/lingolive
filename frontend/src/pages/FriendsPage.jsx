import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getUserFriends, removeFriend, blockUser } from "../lib/api";
import { Link } from "react-router";
import { UsersIcon, MessageSquareIcon, UserMinusIcon, ShieldAlertIcon } from "lucide-react";
import { useSocket } from "../contexts/SocketContext";
import toast from "react-hot-toast";

const FLAG_MAP = {
  english: "🇬🇧", spanish: "🇪🇸", french: "🇫🇷", german: "🇩🇪",
  japanese: "🇯🇵", chinese: "🇨🇳", korean: "🇰🇷", portuguese: "🇧🇷",
  italian: "🇮🇹", russian: "🇷🇺", arabic: "🇸🇦", hindi: "🇮🇳",
};
const getFlag = (lang) => FLAG_MAP[lang?.toLowerCase()] || "🌐";

const FriendsPage = () => {
  const queryClient = useQueryClient();
  const { isOnline } = useSocket();

  const { data: friends = [], isLoading } = useQuery({
    queryKey: ["friends"],
    queryFn: getUserFriends,
  });

  const { mutate: unfriend } = useMutation({
    mutationFn: removeFriend,
    onSuccess: () => {
      toast.success("Friend removed");
      queryClient.invalidateQueries({ queryKey: ["friends"] });
    },
  });

  const { mutate: doBlock } = useMutation({
    mutationFn: blockUser,
    onSuccess: () => {
      toast.success("User blocked");
      queryClient.invalidateQueries({ queryKey: ["friends"] });
    },
  });

  return (
    <div className="min-h-screen p-6" style={{ background: "#0b0d17" }}>
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}
          >
            <UsersIcon size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold" style={{ fontFamily: "'Outfit', sans-serif", color: "#f0f4ff" }}>
              Your Language Friends
            </h1>
            <p className="text-xs" style={{ color: "rgba(240,244,255,0.4)" }}>
              {friends.length} connection{friends.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => <div key={i} className="h-44 rounded-2xl skeleton" />)}
          </div>
        ) : friends.length === 0 ? (
          <div
            className="text-center py-24 rounded-2xl"
            style={{ background: "rgba(255,255,255,0.02)", border: "1px dashed rgba(255,255,255,0.08)" }}
          >
            <UsersIcon size={48} className="mx-auto mb-4 opacity-15" />
            <p className="font-semibold" style={{ color: "rgba(240,244,255,0.6)" }}>No friends yet</p>
            <p className="text-xs mt-1 mb-6" style={{ color: "rgba(240,244,255,0.35)" }}>
              Discover learners on the home page and send them friend requests!
            </p>
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white transition-all duration-200"
              style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}
            >
              Discover Learners
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {friends.map((friend) => {
              const online = isOnline(friend._id);
              return (
                <div
                  key={friend._id}
                  className="p-5 rounded-2xl flex flex-col justify-between transition-all duration-200"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.07)",
                  }}
                >
                  <div className="flex items-center gap-3 mb-4">
                    <div className="relative flex-shrink-0">
                      <img
                        src={friend.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${friend._id}`}
                        alt={friend.fullName}
                        className="w-12 h-12 rounded-xl object-cover"
                      />
                      {online && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2"
                          style={{ background: "#34d399", borderColor: "#0b0d17" }}
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm truncate" style={{ color: "#f0f4ff" }}>
                        {friend.fullName}
                      </h3>
                      {friend.username && (
                        <p className="text-xs truncate" style={{ color: "rgba(240,244,255,0.4)" }}>
                          @{friend.username}
                        </p>
                      )}
                      <p className="text-xs mt-0.5" style={{ color: online ? "#34d399" : "rgba(240,244,255,0.3)" }}>
                        {online ? "Online now" : "Offline"}
                      </p>
                    </div>
                  </div>

                  {/* Languages */}
                  <div className="flex gap-2 mb-4">
                    <div
                      className="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-center truncate"
                      style={{ background: "rgba(124,58,237,0.1)", color: "#a78bfa" }}
                    >
                      {getFlag(friend.nativeLanguage)} {friend.nativeLanguage}
                    </div>
                    <div
                      className="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-center truncate"
                      style={{ background: "rgba(8,145,178,0.1)", color: "#67e8f9" }}
                    >
                      {getFlag(friend.learningLanguage)} {friend.learningLanguage}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2">
                    <Link
                      to={`/chat/${friend._id}`}
                      className="flex-1 py-2 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-all duration-200"
                      style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}
                    >
                      <MessageSquareIcon size={14} />
                      Chat
                    </Link>
                    <button
                      onClick={() => unfriend(friend._id)}
                      className="p-2 rounded-xl text-xs transition-colors"
                      style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(240,244,255,0.4)" }}
                      title="Unfriend"
                    >
                      <UserMinusIcon size={15} />
                    </button>
                    <button
                      onClick={() => doBlock(friend._id)}
                      className="p-2 rounded-xl text-xs transition-colors"
                      style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#f87171" }}
                      title="Block user"
                    >
                      <ShieldAlertIcon size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default FriendsPage;
