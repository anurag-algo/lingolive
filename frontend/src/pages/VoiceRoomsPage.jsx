import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getVoiceRooms, createVoiceRoom, requestJoinVoiceRoom, respondJoinRequest } from "../lib/api";
import { useSocket } from "../contexts/SocketContext";
import useAuthUser from "../hooks/useAuthUser";
import {
  GlobeIcon,
  PlusIcon,
  UsersIcon,
  MicIcon,
  VideoIcon,
  XIcon,
  SparklesIcon,
  CrownIcon,
  CheckIcon,
  ClockIcon,
} from "lucide-react";
import { LANGUAGES } from "../constants/index.js";
import toast from "react-hot-toast";

const FLAG_MAP = {
  english: "🇬🇧", spanish: "🇪🇸", french: "🇫🇷", german: "🇩🇪",
  japanese: "🇯🇵", chinese: "🇨🇳", korean: "🇰🇷", portuguese: "🇧🇷",
  italian: "🇮🇹", russian: "🇷🇺", arabic: "🇸🇦", hindi: "🇮🇳",
};
const getFlag = (lang) => FLAG_MAP[lang?.toLowerCase()] || "🌐";

const VoiceRoomsPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { authUser } = useAuthUser();
  const { socket } = useSocket();

  const [showModal, setShowModal] = useState(false);
  const [filterLang, setFilterLang] = useState("");
  const [pendingHostRequests, setPendingHostRequests] = useState([]);
  const [requestedRoomId, setRequestedRoomId] = useState(null);

  const [newRoom, setNewRoom] = useState({
    name: "",
    description: "",
    topic: "Open Practice",
    language: "english",
    roomType: "video",
    maxParticipants: 4,
  });

  const { data: rooms = [], isLoading } = useQuery({
    queryKey: ["voiceRooms", filterLang],
    queryFn: () => getVoiceRooms(filterLang),
  });

  // Socket Listeners for Real-Time Join Request Notifications & Acceptances
  useEffect(() => {
    if (!socket) return;

    // Listener for Host: Incoming Join Request
    const handleRoomRequestSent = ({ roomId, request }) => {
      toast((t) => (
        <div className="flex items-center gap-3">
          <div>
            <p className="text-xs font-bold text-white">Join Request!</p>
            <p className="text-xs text-slate-300">
              {request.user?.fullName || "A learner"} wants to join your room.
            </p>
          </div>
        </div>
      ));
      setPendingHostRequests((prev) => [...prev, request]);
    };

    // Listener for Learner: Join Request Accepted by Host
    const handleRoomRequestAccepted = ({ roomId, room }) => {
      toast.success("Host accepted your join request! Entering room...");
      queryClient.invalidateQueries({ queryKey: ["voiceRooms"] });
      navigate(`/voice-rooms/${roomId}`);
    };

    // Listener for Learner: Join Request Rejected by Host
    const handleRoomRequestRejected = ({ reason }) => {
      toast.error(reason || "Join request was rejected by room host.");
      setRequestedRoomId(null);
    };

    socket.on("ROOM_REQUEST_SENT", handleRoomRequestSent);
    socket.on("ROOM_REQUEST_ACCEPTED", handleRoomRequestAccepted);
    socket.on("ROOM_REQUEST_REJECTED", handleRoomRequestRejected);

    return () => {
      socket.off("ROOM_REQUEST_SENT", handleRoomRequestSent);
      socket.off("ROOM_REQUEST_ACCEPTED", handleRoomRequestAccepted);
      socket.off("ROOM_REQUEST_REJECTED", handleRoomRequestRejected);
    };
  }, [socket, navigate, queryClient]);

  // Create Room Mutation
  const { mutate: doCreateRoom, isPending: creating } = useMutation({
    mutationFn: createVoiceRoom,
    onSuccess: (room) => {
      toast.success("Voice room created!");
      setShowModal(false);
      queryClient.invalidateQueries({ queryKey: ["voiceRooms"] });
      navigate(`/voice-rooms/${room._id}`);
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to create room");
    },
  });

  // Request Join Room Mutation
  const { mutate: doRequestJoin, isPending: requesting } = useMutation({
    mutationFn: requestJoinVoiceRoom,
    onSuccess: (data, roomId) => {
      if (data.isParticipant) {
        toast.success("Entering room...");
        navigate(`/voice-rooms/${roomId}`);
      } else {
        setRequestedRoomId(roomId);
        toast.success("Join request sent to room host! Waiting for approval...");
        if (socket) {
          socket.emit("ROOM_REQUEST_SENT", { roomId });
        }
      }
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to send request");
    },
  });

  // Respond Join Request Mutation (Host Action)
  const { mutate: doRespondRequest } = useMutation({
    mutationFn: ({ requestId, action }) => respondJoinRequest(requestId, action),
    onSuccess: (data, { requestId, action }) => {
      setPendingHostRequests((prev) => prev.filter((r) => r._id !== requestId));
      toast.success(`Request ${action}!`);
      if (socket) {
        socket.emit("RESPOND_ROOM_REQUEST", { requestId, action });
      }
    },
  });

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!newRoom.name.trim()) return;
    doCreateRoom(newRoom);
  };

  return (
    <div className="min-h-screen p-6" style={{ background: "#0b0d17" }}>
      <div className="max-w-5xl mx-auto">
        {/* Pending Requests Banner for Host */}
        {pendingHostRequests.length > 0 && (
          <div className="mb-6 p-4 rounded-2xl bg-purple-900/40 border border-purple-500/40 space-y-3">
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <ClockIcon size={14} className="text-purple-400" /> Pending Join Requests ({pendingHostRequests.length})
            </h3>
            {pendingHostRequests.map((req) => (
              <div key={req._id} className="flex items-center justify-between p-3 rounded-xl bg-slate-900/80 border border-white/10">
                <div className="flex items-center gap-3">
                  <img src={req.user?.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${req.user?._id}`} alt="User" className="w-8 h-8 rounded-full object-cover" />
                  <div>
                    <p className="text-xs font-bold text-white">{req.user?.fullName}</p>
                    <p className="text-[11px] text-slate-400">Wants to join your practice room</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => doRespondRequest({ requestId: req._id, action: "rejected" })} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20">
                    Reject
                  </button>
                  <button onClick={() => doRespondRequest({ requestId: req._id, action: "accepted" })} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500">
                    Accept
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Page Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white" style={{ fontFamily: "'Outfit', sans-serif" }}>
              Voice & Video Rooms (Free4Talk Style)
            </h1>
            <p className="text-sm mt-0.5 text-slate-400">
              Host or join multi-user practice rooms with approval control
            </p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-200"
            style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)", boxShadow: "0 4px 15px rgba(124,58,237,0.3)" }}
          >
            <PlusIcon size={16} />
            Create Room
          </button>
        </div>

        {/* Filter Bar */}
        <div className="mb-6 max-w-xs">
          <select
            value={filterLang}
            onChange={(e) => setFilterLang(e.target.value)}
            className="w-full p-2.5 rounded-xl text-xs bg-slate-900 border border-white/10 text-white outline-none"
          >
            <option value="">Filter: All Languages</option>
            {LANGUAGES.map((l) => (
              <option key={l} value={l.toLowerCase()}>{l}</option>
            ))}
          </select>
        </div>

        {/* Rooms Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => <div key={i} className="h-44 rounded-2xl skeleton" />)}
          </div>
        ) : rooms.length === 0 ? (
          <div className="text-center py-20 rounded-2xl border border-dashed border-white/10 bg-white/5">
            <GlobeIcon size={48} className="mx-auto mb-3 opacity-20 text-purple-400" />
            <p className="font-semibold text-slate-300">No active rooms right now</p>
            <p className="text-xs mt-1 mb-6 text-slate-500">Be the first to host a Free4Talk room!</p>
            <button onClick={() => setShowModal(true)} className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-purple-600 hover:bg-purple-500">
              Create First Room
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rooms.map((room) => {
              const isHost = room.host?._id === authUser?._id;
              const isRequested = requestedRoomId === room._id;
              const isFull = (room.participants?.length || 1) >= room.maxParticipants;

              return (
                <div key={room._id} className="p-5 rounded-2xl transition-all border border-white/10 bg-white/5 hover:bg-white/[0.07]">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 flex items-center gap-1">
                        {room.roomType === "video" ? <VideoIcon size={12} /> : <MicIcon size={12} />}
                        {room.roomType === "video" ? "Video Room" : "Voice Room"}
                      </span>
                      {isHost && (
                        <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
                          <CrownIcon size={12} /> You (Host)
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400 uppercase font-bold">
                      {getFlag(room.language)} {room.language}
                    </span>
                  </div>

                  <h3 className="font-bold text-base text-white mb-1">{room.name}</h3>
                  {room.description && <p className="text-xs text-slate-300 mb-2">{room.description}</p>}
                  <p className="text-xs mb-4 text-slate-400">📌 Topic: {room.topic}</p>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-2">
                        {(room.participants || []).map((p, i) => (
                          <img key={p._id || i} src={p.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${p._id}`} alt="User" className="w-7 h-7 rounded-full object-cover border-2 border-slate-900" title={p.fullName} />
                        ))}
                      </div>
                      <span className="text-xs text-slate-400">
                        <UsersIcon size={11} className="inline mr-1" />
                        {room.participants?.length || 1}/{room.maxParticipants}
                      </span>
                    </div>

                    <button
                      onClick={() => doRequestJoin(room._id)}
                      disabled={requesting || isRequested || (isFull && !isHost)}
                      className={`flex items-center gap-1.5 text-xs px-4 py-2 rounded-xl font-semibold text-white transition-all ${
                        isRequested
                          ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                          : isFull && !isHost
                          ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                          : "bg-gradient-to-r from-purple-600 to-cyan-600 hover:opacity-90"
                      }`}
                    >
                      {isRequested ? "Request Pending..." : isFull && !isHost ? "Full" : isHost ? "Enter Room" : "Request to Join"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Create Room Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <div className="w-full max-w-md p-6 rounded-2xl glass-dark border border-white/15">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <SparklesIcon size={18} className="text-purple-400" /> Host Free4Talk Room
                </h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                  <XIcon size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Room Name</label>
                  <input type="text" value={newRoom.name} onChange={(e) => setNewRoom({ ...newRoom, name: e.target.value })} placeholder="e.g. English Speaking Club" className="w-full p-2.5 rounded-xl text-xs bg-slate-900 border border-white/10 text-white outline-none" required />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Description (Optional)</label>
                  <input type="text" value={newRoom.description} onChange={(e) => setNewRoom({ ...newRoom, description: e.target.value })} placeholder="Short description of your room..." className="w-full p-2.5 rounded-xl text-xs bg-slate-900 border border-white/10 text-white outline-none" />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Topic</label>
                  <input type="text" value={newRoom.topic} onChange={(e) => setNewRoom({ ...newRoom, topic: e.target.value })} placeholder="e.g. Daily Life & Hobbies" className="w-full p-2.5 rounded-xl text-xs bg-slate-900 border border-white/10 text-white outline-none" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Language</label>
                    <select value={newRoom.language} onChange={(e) => setNewRoom({ ...newRoom, language: e.target.value })} className="w-full p-2.5 rounded-xl text-xs bg-slate-900 border border-white/10 text-white outline-none">
                      {LANGUAGES.map((l) => (
                        <option key={l} value={l.toLowerCase()}>{l}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Room Mode</label>
                    <select value={newRoom.roomType} onChange={(e) => setNewRoom({ ...newRoom, roomType: e.target.value })} className="w-full p-2.5 rounded-xl text-xs bg-slate-900 border border-white/10 text-white outline-none">
                      <option value="video">Video & Voice</option>
                      <option value="voice">Voice Only</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Max Participants (2–5)</label>
                  <select value={newRoom.maxParticipants} onChange={(e) => setNewRoom({ ...newRoom, maxParticipants: Number(e.target.value) })} className="w-full p-2.5 rounded-xl text-xs bg-slate-900 border border-white/10 text-white outline-none">
                    {[2, 3, 4, 5].map((num) => (
                      <option key={num} value={num}>{num} Learners</option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-2.5 rounded-xl text-xs text-slate-400 border border-white/10">Cancel</button>
                  <button type="submit" disabled={creating} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-500">
                    {creating ? "Creating..." : "Host Room"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VoiceRoomsPage;
