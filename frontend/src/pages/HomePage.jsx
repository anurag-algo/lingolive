import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  getOutgoingFriendReqs,
  getRecommendedUsers,
  getUserFriends,
  sendFriendRequest,
} from "../lib/api";
import {
  CheckCircleIcon,
  MapPinIcon,
  RefreshCwIcon,
  UserPlusIcon,
  ZapIcon,
  MessageSquareIcon,
  UsersIcon,
  SearchIcon,
  GlobeIcon,
} from "lucide-react";
import { useSocket } from "../contexts/SocketContext";
import useAuthUser from "../hooks/useAuthUser";
import { LANGUAGES } from "../constants/index.js";
import toast from "react-hot-toast";

const FLAG_MAP = {
  english: "🇬🇧", spanish: "🇪🇸", french: "🇫🇷", german: "🇩🇪",
  japanese: "🇯🇵", chinese: "🇨🇳", korean: "🇰🇷", portuguese: "🇧🇷",
  italian: "🇮🇹", russian: "🇷🇺", arabic: "🇸🇦", hindi: "🇮🇳",
};

const getFlag = (lang) => FLAG_MAP[lang?.toLowerCase()] || "🌐";

const CEFR_COLORS = {
  A1: { bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.3)", text: "#34d399" },
  A2: { bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.3)", text: "#34d399" },
  B1: { bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.3)", text: "#fbbf24" },
  B2: { bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.3)", text: "#fbbf24" },
  C1: { bg: "rgba(239,68,68,0.1)", border: "rgba(239,68,68,0.3)", text: "#f87171" },
  C2: { bg: "rgba(239,68,68,0.1)", border: "rgba(239,68,68,0.3)", text: "#f87171" },
};

const UserCard = ({ user, hasSentRequest, onSendRequest, isPending }) => {
  const { isOnline } = useSocket();
  const online = isOnline(user._id);
  const level = user.languageLevel || "A1";
  const levelStyle = CEFR_COLORS[level] || CEFR_COLORS.A1;

  return (
    <div
      className="rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all duration-300 group cursor-default"
      style={{
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.07)",
      }}
    >
      {/* User header */}
      <div className="flex items-center gap-3">
        <div className="relative flex-shrink-0">
          <img
            src={user.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${user._id}`}
            alt={user.fullName}
            className="w-12 h-12 rounded-xl object-cover"
            style={{ border: "1px solid rgba(255,255,255,0.1)" }}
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
            {user.fullName}
          </h3>
          {user.username && (
            <p className="text-xs truncate" style={{ color: "rgba(240,244,255,0.4)" }}>
              @{user.username}
            </p>
          )}
          {user.location && (
            <p className="text-xs flex items-center gap-1 mt-0.5" style={{ color: "rgba(240,244,255,0.35)" }}>
              <MapPinIcon size={10} />
              {user.location}
            </p>
          )}
        </div>
        <span
          className="text-xs font-bold px-2 py-1 rounded-lg flex-shrink-0"
          style={{ background: levelStyle.bg, border: `1px solid ${levelStyle.border}`, color: levelStyle.text }}
        >
          {level}
        </span>
      </div>

      {/* Language pair */}
      <div className="flex gap-2">
        <div
          className="flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs"
          style={{ background: "rgba(124,58,237,0.1)", border: "1px solid rgba(124,58,237,0.2)", color: "#a78bfa" }}
        >
          <span>{getFlag(user.nativeLanguage)}</span>
          <span className="font-medium capitalize truncate">{user.nativeLanguage || "—"}</span>
        </div>
        <div
          className="flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs"
          style={{ background: "rgba(8,145,178,0.1)", border: "1px solid rgba(8,145,178,0.2)", color: "#67e8f9" }}
        >
          <span>{getFlag(user.learningLanguage)}</span>
          <span className="font-medium capitalize truncate">Learning {user.learningLanguage || "—"}</span>
        </div>
      </div>

      {/* Bio */}
      {user.bio && (
        <p className="text-xs leading-relaxed line-clamp-2" style={{ color: "rgba(240,244,255,0.5)" }}>
          {user.bio}
        </p>
      )}

      {/* Action */}
      <button
        onClick={() => onSendRequest(user._id)}
        disabled={hasSentRequest || isPending}
        className="w-full py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all duration-200"
        style={
          hasSentRequest
            ? { background: "rgba(52,211,153,0.15)", border: "1px solid rgba(52,211,153,0.3)", color: "#34d399", cursor: "default" }
            : { background: "linear-gradient(135deg, #7c3aed, #0891b2)", color: "white", boxShadow: "0 4px 15px rgba(124,58,237,0.25)" }
        }
      >
        {hasSentRequest ? (
          <><CheckCircleIcon size={15} /> Request Sent</>
        ) : isPending ? (
          <>Sending...</>
        ) : (
          <><UserPlusIcon size={15} /> Connect</>
        )}
      </button>
    </div>
  );
};

const FriendCard = ({ friend }) => {
  const { isOnline } = useSocket();
  const online = isOnline(friend._id);

  return (
    <Link
      to={`/chat/${friend._id}`}
      className="flex items-center gap-3 p-3 rounded-xl transition-all duration-200 group"
      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
    >
      <div className="relative flex-shrink-0">
        <img
          src={friend.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${friend._id}`}
          alt={friend.fullName}
          className="w-9 h-9 rounded-xl object-cover"
        />
        {online && (
          <span
            className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2"
            style={{ background: "#34d399", borderColor: "#0b0d17" }}
          />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate" style={{ color: "#f0f4ff" }}>{friend.fullName}</p>
        <p className="text-xs truncate" style={{ color: "rgba(240,244,255,0.4)" }}>
          {getFlag(friend.nativeLanguage)} → {getFlag(friend.learningLanguage)}
        </p>
      </div>
      <MessageSquareIcon size={15} style={{ color: "rgba(124,58,237,0.5)" }} className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
    </Link>
  );
};

const HomePage = () => {
  const { authUser } = useAuthUser();
  const queryClient = useQueryClient();
  const [outgoingIds, setOutgoingIds] = useState(new Set());
  const [filters, setFilters] = useState({ nativeLanguage: "", learningLanguage: "", search: "" });

  const { data: friends = [], isLoading: loadingFriends } = useQuery({
    queryKey: ["friends"],
    queryFn: getUserFriends,
  });

  const { data: discoveryData, isLoading: loadingUsers } = useQuery({
    queryKey: ["users", filters],
    queryFn: () => getRecommendedUsers(filters),
  });

  const recommendedUsers = discoveryData?.users || [];

  const { data: outgoingReqs = [] } = useQuery({
    queryKey: ["outgoingFriendReqs"],
    queryFn: getOutgoingFriendReqs,
  });

  useEffect(() => {
    const ids = new Set((outgoingReqs || []).map((r) => r?.recipient?._id || r?.recipient || r?._id).filter(Boolean));
    setOutgoingIds(ids);
  }, [outgoingReqs]);

  const { mutate: doSendRequest, isPending } = useMutation({
    mutationFn: (targetUserId) => sendFriendRequest(targetUserId),
    onSuccess: (data, targetUserId) => {
      toast.success("Friend request sent!");
      setOutgoingIds((prev) => new Set([...prev, targetUserId]));
      queryClient.invalidateQueries({ queryKey: ["outgoingFriendReqs"] });
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to send request");
    },
  });

  const filteredUsers = useMemo(() => {
    return recommendedUsers.filter((u) => {
      const nativeOk = !filters.nativeLanguage || u.nativeLanguage === filters.nativeLanguage;
      const learningOk = !filters.learningLanguage || u.learningLanguage === filters.learningLanguage;
      const searchOk = !filters.search || u.fullName.toLowerCase().includes(filters.search.toLowerCase());
      return nativeOk && learningOk && searchOk;
    });
  }, [recommendedUsers, filters]);

  const selectStyle = {
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.08)",
    color: "rgba(240,244,255,0.8)",
    borderRadius: "10px",
    padding: "8px 12px",
    fontSize: "13px",
    outline: "none",
    width: "100%",
  };

  return (
    <div className="min-h-screen" style={{ background: "#0b0d17" }}>
      {/* Hero welcome bar */}
      <div className="px-6 py-5 border-b border-white/5">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-2xl font-bold text-white" style={{ fontFamily: "'Outfit', sans-serif" }}>
            Welcome back, {authUser?.fullName?.split(" ")[0]} 👋
          </h1>
          <p className="text-sm mt-0.5 text-slate-400">
            Discover language partners and start practicing today
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8 flex gap-8">
        {/* Main content */}
        <div className="flex-1 min-w-0 space-y-10">

          {/* Quick actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              to="/quick-match"
              className="flex items-center gap-4 p-5 rounded-2xl transition-all border border-purple-500/30 bg-purple-950/20 hover:border-purple-500/50"
            >
              <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-purple-600 to-cyan-600">
                <ZapIcon size={22} className="text-white" />
              </div>
              <div>
                <p className="font-bold text-sm text-white">Quick Match</p>
                <p className="text-xs mt-0.5 text-slate-400">Find a random language partner now</p>
              </div>
            </Link>

            <Link
              to="/voice-rooms"
              className="flex items-center gap-4 p-5 rounded-2xl transition-all border border-cyan-500/30 bg-cyan-950/20 hover:border-cyan-500/50"
            >
              <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-cyan-600 to-emerald-600">
                <GlobeIcon size={22} className="text-white" />
              </div>
              <div>
                <p className="font-bold text-sm text-white">Rooms</p>
                <p className="text-xs mt-0.5 text-slate-400">Join a live group conversation</p>
              </div>
            </Link>
          </div>

          {/* Discover learners */}
          <section>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-white" style={{ fontFamily: "'Outfit', sans-serif" }}>
                  Discover Learners
                </h2>
                <p className="text-xs mt-0.5 text-slate-400">
                  {filteredUsers.length} partner{filteredUsers.length !== 1 ? "s" : ""} available
                </p>
              </div>
              <button
                onClick={() => setFilters({ nativeLanguage: "", learningLanguage: "", search: "" })}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-slate-400 border border-white/10 hover:text-purple-400"
              >
                <RefreshCwIcon size={12} /> Reset
              </button>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
              <div className="relative">
                <SearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  placeholder="Search by name..."
                  className="w-full pl-8 py-2 text-sm rounded-xl outline-none"
                  style={{ ...selectStyle, paddingLeft: "32px" }}
                />
              </div>
              <select
                value={filters.nativeLanguage}
                onChange={(e) => setFilters({ ...filters, nativeLanguage: e.target.value })}
                style={selectStyle}
              >
                <option value="">Native: All languages</option>
                {LANGUAGES.map((l) => (
                  <option key={l} value={l.toLowerCase()}>{l}</option>
                ))}
              </select>
              <select
                value={filters.learningLanguage}
                onChange={(e) => setFilters({ ...filters, learningLanguage: e.target.value })}
                style={selectStyle}
              >
                <option value="">Learning: All languages</option>
                {LANGUAGES.map((l) => (
                  <option key={l} value={l.toLowerCase()}>{l}</option>
                ))}
              </select>
            </div>

            {loadingUsers ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="h-60 rounded-2xl skeleton" />
                ))}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center py-16 rounded-2xl border border-dashed border-white/10 bg-white/5">
                <GlobeIcon size={40} className="mx-auto mb-3 opacity-20 text-purple-400" />
                <p className="font-semibold text-slate-300">No learners found</p>
                <p className="text-sm mt-1 text-slate-500">Try adjusting your filters</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredUsers.map((user) => (
                  <UserCard
                    key={user._id}
                    user={user}
                    hasSentRequest={outgoingIds.has(user._id)}
                    onSendRequest={doSendRequest}
                    isPending={isPending}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right sidebar — Friends panel */}
        <div className="hidden xl:flex flex-col w-72 flex-shrink-0 gap-4">
          <div className="rounded-2xl p-4 sticky top-6 bg-white/5 border border-white/10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-sm text-white" style={{ fontFamily: "'Outfit', sans-serif" }}>
                Your Friends
              </h3>
              <Link to="/friends" className="text-xs text-purple-400 hover:underline">
                See all
              </Link>
            </div>

            {loadingFriends ? (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => <div key={i} className="h-12 rounded-xl skeleton" />)}
              </div>
            ) : friends.length === 0 ? (
              <div className="text-center py-8">
                <UsersIcon size={32} className="mx-auto mb-2 opacity-20 text-purple-400" />
                <p className="text-xs text-slate-400">
                  No friends yet. Connect with learners to get started!
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {friends.slice(0, 8).map((friend) => (
                  <FriendCard key={friend._id} friend={friend} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
