import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useSocket } from "../contexts/SocketContext";
import useAuthUser from "../hooks/useAuthUser";
import { getVoiceRoomById, respondJoinRequest } from "../lib/api";
import {
  MicIcon,
  MicOffIcon,
  VideoIcon,
  VideoOffIcon,
  PhoneOffIcon,
  Share2Icon,
  MessageSquareIcon,
  ZapIcon,
  Volume2Icon,
  XIcon,
  SendIcon,
  CrownIcon,
  UserXIcon,
  UsersIcon,
  ClockIcon,
} from "lucide-react";
import toast from "react-hot-toast";

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

const VoiceRoomCallPage = () => {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { authUser } = useAuthUser();
  const { socket } = useSocket();

  // Media & Peers State
  const [localStream, setLocalStream] = useState(null);
  const [peerConnections, setPeerConnections] = useState([]); // Array of { socketId, userId, pc, stream }
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [activeSpeakerId, setActiveSpeakerId] = useState(null);

  // Room Details & State
  const [room, setRoom] = useState(null);
  const [showChat, setShowChat] = useState(true);
  const [showParticipants, setShowParticipants] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [pendingRequests, setPendingRequests] = useState([]);

  const localVideoRef = useRef(null);
  const pcsRef = useRef(new Map()); // socketId -> { pc, userId }
  const chatEndRef = useRef(null);
  const audioContextRef = useRef(null);

  // Fetch Room Info
  useEffect(() => {
    async function loadRoom() {
      try {
        const data = await getVoiceRoomById(roomId);
        setRoom(data);
      } catch (err) {
        toast.error("Room not found or no longer active.");
        navigate("/voice-rooms");
      }
    }
    if (roomId) loadRoom();
  }, [roomId, navigate]);

  const isHost = room?.host?._id === authUser?._id;

  // Acquire Media
  useEffect(() => {
    let stream = null;

    async function initMedia() {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const hasVideo = devices.some((d) => d.kind === "videoinput");

        if (hasVideo && room?.roomType !== "voice") {
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          } catch {
            stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
            setIsVideoOff(true);
          }
        } else {
          stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
          setIsVideoOff(true);
        }

        setLocalStream(stream);
        setupAudioAnalyser(stream, authUser?._id);
      } catch (err) {
        toast.error("Could not access microphone or camera.");
      }
    }

    if (room) initMedia();

    return () => {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (audioContextRef.current) audioContextRef.current.close();
    };
  }, [room, authUser?._id]);

  // Local Video Ref Binding
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
      localVideoRef.current.play().catch(() => {});
    }
  }, [localStream, localVideoRef]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  // Active Speaker Audio Analyser
  const setupAudioAnalyser = (stream, speakerId) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const checkVolume = () => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const avg = sum / dataArray.length;
        if (avg > 25) {
          setActiveSpeakerId(speakerId);
        } else if (activeSpeakerId === speakerId) {
          setActiveSpeakerId(null);
        }
        requestAnimationFrame(checkVolume);
      };

      checkVolume();
    } catch {}
  };

  // Multi-Participant Native RTCPeerConnection Mesh Setup
  useEffect(() => {
    if (!socket || !localStream || !roomId) return;

    socket.emit("JOIN_VOICE_ROOM_SOCKET", { roomId }, (response) => {
      if (!response?.success) {
        toast.error(response?.message || "Failed to join room socket");
        return;
      }

      const existing = response.existingParticipants || [];
      existing.forEach(({ socketId, userId: targetUserId }) => {
        createPeerConnection(socketId, targetUserId, true);
      });
    });

    async function createPeerConnection(targetSocketId, targetUserId, isInitiator) {
      if (pcsRef.current.has(targetSocketId)) return pcsRef.current.get(targetSocketId).pc;

      const pc = new RTCPeerConnection(ICE_SERVERS);
      const peerObj = { socketId: targetSocketId, userId: targetUserId, pc, stream: null };
      pcsRef.current.set(targetSocketId, peerObj);

      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));

      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        peerObj.stream = remoteStream;
        setPeerConnections(Array.from(pcsRef.current.values()));
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit("ROOM_WEBRTC_SIGNAL", {
            targetSocketId,
            signal: { candidate: event.candidate },
            roomId,
          });
        }
      };

      if (isInitiator) {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit("ROOM_WEBRTC_SIGNAL", {
            targetSocketId,
            signal: { sdp: pc.localDescription },
            roomId,
          });
        } catch {}
      }

      setPeerConnections(Array.from(pcsRef.current.values()));
      return pc;
    }

    const handleUserJoined = ({ socketId, userId: targetUserId, user }) => {
      toast.success(`${user?.fullName || "A learner"} joined the room!`);
      createPeerConnection(socketId, targetUserId, false);
    };

    const handleRoomSignal = async ({ senderSocketId, senderUserId, signal }) => {
      let peerObj = pcsRef.current.get(senderSocketId);
      if (!peerObj) {
        const pc = await createPeerConnection(senderSocketId, senderUserId, false);
        peerObj = pcsRef.current.get(senderSocketId);
      }

      const pc = peerObj?.pc;
      if (!pc || pc.signalingState === "closed") return;

      try {
        if (signal?.sdp) {
          if (signal.sdp.type === "offer") {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            socket.emit("ROOM_WEBRTC_SIGNAL", {
              targetSocketId: senderSocketId,
              signal: { sdp: pc.localDescription },
              roomId,
            });
          } else if (signal.sdp.type === "answer") {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          }
        } else if (signal?.candidate) {
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          }
        }
      } catch {}
    };

    const handleUserLeft = ({ socketId }) => {
      const peerObj = pcsRef.current.get(socketId);
      if (peerObj && peerObj.pc) peerObj.pc.close();
      pcsRef.current.delete(socketId);
      setPeerConnections(Array.from(pcsRef.current.values()));
    };

    const handleRoomMessage = (msg) => {
      setChatMessages((prev) => [...prev, msg]);
    };

    const handleRoomRequestSent = ({ request }) => {
      if (isHost) {
        toast.info(`${request.user?.fullName} requested to join!`);
        setPendingRequests((prev) => [...prev, request]);
      }
    };

    const handleHostKicked = ({ targetUserId }) => {
      if (targetUserId?.toString() === authUser?._id?.toString()) {
        toast.error("You were removed from the room by the host.");
        handleLeaveRoom();
      }
    };

    const handleRoomClosed = () => {
      toast.error("The room has been closed by the host.");
      handleLeaveRoom();
    };

    socket.on("ROOM_JOINED", handleUserJoined);
    socket.on("ROOM_WEBRTC_SIGNAL", handleRoomSignal);
    socket.on("ROOM_LEFT", handleUserLeft);
    socket.on("ROOM_MESSAGE", handleRoomMessage);
    socket.on("ROOM_REQUEST_SENT", handleRoomRequestSent);
    socket.on("HOST_KICKED_USER", handleHostKicked);
    socket.on("ROOM_CLOSED", handleRoomClosed);

    return () => {
      socket.emit("ROOM_LEFT", { roomId });
      socket.off("ROOM_JOINED", handleUserJoined);
      socket.off("ROOM_WEBRTC_SIGNAL", handleRoomSignal);
      socket.off("ROOM_LEFT", handleUserLeft);
      socket.off("ROOM_MESSAGE", handleRoomMessage);
      socket.off("ROOM_REQUEST_SENT", handleRoomRequestSent);
      socket.off("HOST_KICKED_USER", handleHostKicked);
      socket.off("ROOM_CLOSED", handleRoomClosed);
      pcsRef.current.forEach(({ pc }) => pc && pc.close());
      pcsRef.current.clear();
    };
  }, [socket, localStream, roomId, isHost, authUser?._id]);

  // Host Action: Respond to pending join request
  const handleHostRespondRequest = async (requestId, action) => {
    try {
      await respondJoinRequest(requestId, action);
      setPendingRequests((prev) => prev.filter((r) => r._id !== requestId));
      toast.success(`Request ${action}`);
      if (socket) {
        socket.emit("RESPOND_ROOM_REQUEST", { requestId, action });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to respond");
    }
  };

  // Host Action: Kick User or End Room
  const handleHostAction = (action, targetUserId) => {
    if (!socket || !isHost) return;
    socket.emit("ROOM_HOST_ACTION", { roomId, action, targetUserId });
    if (action === "END_ROOM") {
      handleLeaveRoom();
    }
  };

  // Controls: Mute
  const toggleAudio = () => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  // Controls: Camera
  const toggleVideo = () => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  // Controls: Screen Share
  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = screenStream.getVideoTracks()[0];

        pcsRef.current.forEach(({ pc }) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === "video");
          if (sender) sender.replaceTrack(screenTrack);
        });

        if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
        if (socket) socket.emit("ROOM_SCREEN_SHARE_STARTED", { roomId });

        screenTrack.onended = () => stopScreenShare();
        setIsScreenSharing(true);
        toast.success("Screen sharing started");
      } catch {
        toast.error("Screen sharing cancelled.");
      }
    } else {
      stopScreenShare();
    }
  };

  const stopScreenShare = () => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      pcsRef.current.forEach(({ pc }) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender && videoTrack) sender.replaceTrack(videoTrack);
      });
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = localStream;
    if (socket) socket.emit("ROOM_SCREEN_SHARE_STOPPED", { roomId });
    setIsScreenSharing(false);
    toast.success("Screen sharing stopped");
  };

  // Send Group Chat
  const handleSendChat = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !socket) return;
    socket.emit("ROOM_MESSAGE", { roomId, text: chatInput });
    setChatInput("");
  };

  // Leave Room
  const handleLeaveRoom = () => {
    if (localStream) localStream.getTracks().forEach((t) => t.stop());
    pcsRef.current.forEach(({ pc }) => pc && pc.close());
    navigate("/voice-rooms", { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 md:p-6 relative overflow-hidden" style={{ background: "#070810" }}>
      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-5 py-3 rounded-2xl glass-dark border border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}>
            <ZapIcon size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white flex items-center gap-2" style={{ fontFamily: "'Outfit', sans-serif" }}>
              {room?.name || "Free4Talk Room Workspace"}
              {isHost && <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40">Host</span>}
            </h1>
            <p className="text-[11px] text-slate-400">📌 Topic: {room?.topic || "Conversation"}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button onClick={() => setShowParticipants(!showParticipants)} className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-500/10 border border-purple-500/30 text-purple-300 hover:bg-purple-500/20">
            <UsersIcon size={14} /> Participants ({peerConnections.length + 1}/{room?.maxParticipants || 4})
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="relative z-10 flex-1 my-4 flex gap-4 min-h-0 items-stretch">
        {/* Video Grid */}
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-center overflow-y-auto scrollbar-thin p-1">
          {/* Local User Tile */}
          <div className={`relative w-full h-full min-h-[220px] rounded-2xl overflow-hidden flex items-center justify-center border transition-all ${activeSpeakerId === authUser?._id ? "ring-2 ring-emerald-400 border-emerald-400" : "border-white/10"}`} style={{ background: "rgba(17,19,32,0.9)" }}>
            <video ref={localVideoRef} autoPlay playsInline muted className={`w-full h-full object-cover ${isVideoOff ? "hidden" : "block"}`} />
            {isVideoOff && (
              <div className="text-center p-4">
                <img src={authUser?.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${authUser?._id}`} alt="You" className="w-16 h-16 rounded-full object-cover mx-auto mb-2 border border-purple-500/30" />
                <p className="text-xs font-semibold text-white">You ({authUser?.fullName?.split(" ")[0]})</p>
              </div>
            )}
            <div className="absolute top-3 left-3 px-3 py-1.5 rounded-xl glass-dark border border-white/10 flex items-center gap-2">
              <span className="text-xs font-semibold text-white">You</span>
              {isMuted && <MicOffIcon size={13} className="text-rose-400" />}
              {activeSpeakerId === authUser?._id && <Volume2Icon size={13} className="text-emerald-400 animate-pulse" />}
            </div>
          </div>

          {/* Remote Participants Video Tiles */}
          {peerConnections.map(({ socketId, userId, stream }) => (
            <RoomPeerNativeTile key={socketId} stream={stream} userId={userId} activeSpeakerId={activeSpeakerId} />
          ))}
        </div>

        {/* Side Group Text Chat Drawer */}
        {showChat && (
          <div className="w-80 rounded-2xl flex flex-col glass-dark border border-white/10 overflow-hidden flex-shrink-0">
            <div className="p-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <MessageSquareIcon size={14} className="text-purple-400" /> Room Group Chat
              </span>
              <button onClick={() => setShowChat(false)} className="p-1 rounded-lg text-slate-400 hover:text-white">
                <XIcon size={14} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 scrollbar-thin text-xs">
              {chatMessages.length === 0 ? (
                <p className="text-center text-slate-500 py-12">No room messages yet. Chat with group below!</p>
              ) : (
                chatMessages.map((msg, i) => {
                  const isMe = msg.senderId === authUser?._id;
                  return (
                    <div key={i} className={`p-2.5 rounded-xl border ${isMe ? "bg-purple-900/40 border-purple-500/30 ml-4" : "bg-slate-800/80 border-white/10 mr-4"}`}>
                      {!isMe && <p className="font-bold text-teal-400 text-[11px] mb-0.5">{msg.senderName}</p>}
                      <p className="text-slate-200">{msg.text}</p>
                      <span className="text-[10px] text-slate-400 block text-right mt-1">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSendChat} className="p-2 border-t border-white/10 flex gap-2">
              <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Group chat..." className="flex-1 px-3 py-2 rounded-xl text-xs outline-none bg-slate-900 border border-white/10 text-white" />
              <button type="submit" className="p-2 rounded-xl bg-purple-600 text-white">
                <SendIcon size={14} />
              </button>
            </form>
          </div>
        )}

        {/* Participant List Side Panel */}
        {showParticipants && (
          <div className="w-72 rounded-2xl flex flex-col glass-dark border border-white/10 overflow-hidden flex-shrink-0 p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                <UsersIcon size={14} className="text-purple-400" /> Participant List
              </h3>
              <button onClick={() => setShowParticipants(false)} className="text-slate-400 hover:text-white">
                <XIcon size={14} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-between">
                <span className="font-bold text-white">You ({authUser?.fullName?.split(" ")[0]})</span>
                {isHost && <CrownIcon size={14} className="text-amber-400" />}
              </div>

              {peerConnections.map(({ socketId, userId }) => (
                <div key={socketId} className="p-2.5 rounded-xl bg-slate-900/60 border border-white/10 flex items-center justify-between">
                  <span className="text-slate-200">Learner</span>
                  {isHost && (
                    <button onClick={() => handleHostAction("KICK", userId)} className="p-1 rounded text-rose-400 hover:bg-rose-500/20" title="Kick Participant">
                      <UserXIcon size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {isHost && (
              <button onClick={() => handleHostAction("END_ROOM")} className="w-full py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-500">
                End Room (Host)
              </button>
            )}
          </div>
        )}
      </main>

      {/* Controls Footer */}
      <footer className="relative z-10 flex items-center justify-center gap-3 py-3 px-6 rounded-2xl glass-dark border border-white/10 max-w-xl mx-auto w-full">
        <button onClick={toggleAudio} className={`p-3 rounded-xl transition-all ${isMuted ? "bg-rose-500/20 text-rose-400 border border-rose-500/40" : "bg-white/5 text-slate-200 border border-white/10 hover:bg-white/10"}`} title={isMuted ? "Unmute Mic" : "Mute Mic"}>
          {isMuted ? <MicOffIcon size={18} /> : <MicIcon size={18} />}
        </button>

        <button onClick={toggleVideo} className={`p-3 rounded-xl transition-all ${isVideoOff ? "bg-rose-500/20 text-rose-400 border border-rose-500/40" : "bg-white/5 text-slate-200 border border-white/10 hover:bg-white/10"}`} title={isVideoOff ? "Turn On Camera" : "Turn Off Camera"}>
          {isVideoOff ? <VideoOffIcon size={18} /> : <VideoIcon size={18} />}
        </button>

        <button onClick={toggleScreenShare} className={`p-3 rounded-xl transition-all ${isScreenSharing ? "bg-teal-500/20 text-teal-400 border border-teal-500/40" : "bg-white/5 text-slate-200 border border-white/10 hover:bg-white/10"}`} title="Share Screen">
          <Share2Icon size={18} />
        </button>

        <button onClick={() => setShowChat(!showChat)} className={`p-3 rounded-xl transition-all ${showChat ? "bg-purple-500/20 text-purple-400 border border-purple-500/40" : "bg-white/5 text-slate-200 border border-white/10 hover:bg-white/10"}`} title="Room Chat">
          <MessageSquareIcon size={18} />
        </button>

        <button onClick={handleLeaveRoom} className="px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-600/30">
          <PhoneOffIcon size={16} /> Leave Room
        </button>
      </footer>
    </div>
  );
};

const RoomPeerNativeTile = ({ stream, userId, activeSpeakerId }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream]);

  const isSpeaking = activeSpeakerId === userId;

  return (
    <div className={`relative w-full h-full min-h-[220px] rounded-2xl overflow-hidden flex items-center justify-center border transition-all ${isSpeaking ? "ring-2 ring-emerald-400 border-emerald-400" : "border-white/10"}`} style={{ background: "rgba(17,19,32,0.9)" }}>
      <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
      {!stream && (
        <div className="text-center p-4">
          <img src={`https://api.dicebear.com/9.x/bottts/svg?seed=${userId}`} alt="Learner" className="w-16 h-16 rounded-full object-cover mx-auto mb-2 border border-purple-500/30" />
          <p className="text-xs font-semibold text-white">Learner</p>
        </div>
      )}
      {isSpeaking && (
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-xl glass-dark border border-emerald-500/40 text-emerald-400 text-xs flex items-center gap-1">
          <Volume2Icon size={12} className="animate-pulse" /> Speaking
        </div>
      )}
    </div>
  );
};

export default VoiceRoomCallPage;
