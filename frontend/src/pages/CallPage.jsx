import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import useWebRTC from "../hooks/useWebRTC";
import useAuthUser from "../hooks/useAuthUser";
import { useSocket } from "../contexts/SocketContext";
import { sendFriendRequest, sendReport } from "../lib/api";
import {
  MicIcon,
  MicOffIcon,
  VideoIcon,
  VideoOffIcon,
  PhoneOffIcon,
  ZapIcon,
  MessageSquareIcon,
  ShieldAlertIcon,
  UserPlusIcon,
  XIcon,
  SendIcon,
  StarIcon,
  CheckCircleIcon,
} from "lucide-react";
import toast from "react-hot-toast";

const REPORT_REASONS = [
  { id: "HARASSMENT", label: "Harassment or Bullying" },
  { id: "SPAM", label: "Spam or Advertising" },
  { id: "INAPPROPRIATE_CONTENT", label: "Inappropriate Content" },
  { id: "HATE_SPEECH", label: "Hate Speech" },
  { id: "OTHER", label: "Other Issues" },
];

const CallPage = () => {
  const { sessionId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { authUser } = useAuthUser();
  const { socket } = useSocket();

  const { role, partner } = location.state || {};
  const initialIsInitiator = location.state?.role ? role === "initiator" : undefined;
  const partnerUserId = partner?._id || (sessionId?.includes("-") ? sessionId.split("-").find((id) => id !== authUser?._id) : undefined);

  const [callDuration, setCallDuration] = useState(0);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatText, setChatText] = useState("");

  // Post-call modal states
  const [showPostCallModal, setShowPostCallModal] = useState(false);
  const [rating, setRating] = useState(5);
  const [hasSentFriendReq, setHasSentFriendReq] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("HARASSMENT");
  const [reportDescription, setReportDescription] = useState("");
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const {
    localVideoRef,
    remoteVideoRef,
    localStream,
    remoteStream,
    isAudioMuted,
    isVideoOff,
    callConnected,
    partnerMediaState,
    partnerUser: resolvedPartner,
    toggleAudio,
    toggleVideo,
    leaveCall,
  } = useWebRTC(sessionId, initialIsInitiator, partnerUserId);

  const activePartner = partner || resolvedPartner;
  const activePartnerId = activePartner?._id || partnerUserId;

  useEffect(() => {
    console.log(`[CallPage] Mounted for session: ${sessionId}, Partner:`, activePartner);
  }, [sessionId, activePartner]);

  // Call duration timer once WebRTC is connected
  useEffect(() => {
    let timer = null;
    if (callConnected) {
      timer = setInterval(() => setCallDuration((d) => d + 1), 1000);
    }
    return () => clearInterval(timer);
  }, [callConnected]);

  // Socket listener for in-call text messages & partner disconnect
  useEffect(() => {
    if (!socket) return;

    const handleInCallMessage = ({ senderId, text, timestamp }) => {
      console.log("[CallPage] In-call text message received:", text);
      setChatMessages((prev) => [
        ...prev,
        { senderId, text, timestamp: timestamp || Date.now() },
      ]);
    };

    const handlePartnerLeft = () => {
      console.log("[CallPage] Partner left call event received.");
      toast.error("Partner has disconnected from the call.");
      setShowPostCallModal(true);
    };

    socket.on("IN_CALL_MESSAGE", handleInCallMessage);
    socket.on("PARTNER_LEFT_CALL", handlePartnerLeft);

    return () => {
      socket.off("IN_CALL_MESSAGE", handleInCallMessage);
      socket.off("PARTNER_LEFT_CALL", handlePartnerLeft);
    };
  }, [socket]);

  // Send in-call text message
  const handleSendInCallMessage = (e) => {
    e.preventDefault();
    if (!chatText.trim() || !socket) return;

    const msg = {
      senderId: authUser._id,
      text: chatText.trim(),
      timestamp: Date.now(),
    };

    socket.emit("IN_CALL_MESSAGE", {
      targetUserId: activePartnerId,
      sessionId,
      ...msg,
    });

    setChatMessages((prev) => [...prev, msg]);
    setChatText("");
  };

  const handleEndCall = () => {
    leaveCall();
    setShowPostCallModal(true);
  };

  const handleSendFriendRequest = async () => {
    if (!activePartnerId) return;
    try {
      await sendFriendRequest(activePartnerId, sessionId);
      setHasSentFriendReq(true);
      toast.success("Friend request sent! 🎉");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to send request");
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!activePartnerId) return;
    setIsSubmittingReport(true);
    try {
      await sendReport({
        reportedUserId: activePartnerId,
        reason: reportReason,
        description: reportDescription,
        sessionId,
      });
      toast.success("Report submitted to moderation. Thank you!");
      setShowReportModal(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to submit report");
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const formatTimer = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 md:p-6 relative overflow-hidden" style={{ background: "#070810" }}>
      {/* Ambient Lighting */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-96 opacity-15 pointer-events-none blur-3xl" style={{ background: "radial-gradient(ellipse at top, #7c3aed, transparent)" }} />

      {/* Top Header */}
      <header className="relative z-10 flex items-center justify-between px-4 py-3 rounded-2xl glass-dark border border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}>
            <ZapIcon size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white flex items-center gap-2" style={{ fontFamily: "'Outfit', sans-serif" }}>
              Live Call
              <span className="text-xs font-normal text-slate-400">• {activePartner?.fullName || "Partner"}</span>
            </h1>
            <p className="text-[11px] text-slate-400">Session ID: {sessionId?.slice(0, 18)}...</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold"
            style={{
              background: callConnected ? "rgba(52,211,153,0.12)" : "rgba(251,191,36,0.12)",
              border: `1px solid ${callConnected ? "rgba(52,211,153,0.3)" : "rgba(251,191,36,0.3)"}`,
              color: callConnected ? "#34d399" : "#fbbf24",
            }}
          >
            <span className={`w-2 h-2 rounded-full ${callConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400 animate-ping"}`} />
            {callConnected ? `Connected (${formatTimer(callDuration)})` : "Connecting WebRTC..."}
          </div>
        </div>
      </header>

      {/* Main Video Stage */}
      <main className="relative z-10 flex-1 my-4 flex gap-4 min-h-0 items-stretch">
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 items-center min-h-0">
          {/* Remote Video Tile */}
          <div className="relative w-full h-full min-h-[260px] md:min-h-[420px] rounded-2xl overflow-hidden flex items-center justify-center border" style={{ background: "rgba(17,19,32,0.9)", borderColor: "rgba(255,255,255,0.08)" }}>
            {/* HTML Video Element - Always kept rendered in DOM for srcObject binding */}
            <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />

            {/* Overlay Placeholder if camera off or WebRTC connecting */}
            {(partnerMediaState.isVideoOff || !callConnected || !remoteStream) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-slate-950/90 backdrop-blur-md">
                <div className="w-20 h-20 rounded-full mb-3 flex items-center justify-center border border-purple-500/30 bg-purple-500/10">
                  <img src={activePartner?.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${activePartnerId || "partner"}`} alt="Partner" className="w-16 h-16 rounded-full object-cover" />
                </div>
                <p className="text-sm font-semibold text-white">{activePartner?.fullName || "Partner"}</p>
                <p className="text-xs text-slate-400 mt-1">{!callConnected ? "Connecting WebRTC signal..." : "Partner's camera is off"}</p>
              </div>
            )}

            <div className="absolute top-3 left-3 px-3 py-1.5 rounded-xl glass-dark border border-white/10 flex items-center gap-2">
              <span className="text-xs font-semibold text-white">{activePartner?.fullName || "Partner"}</span>
              {partnerMediaState.isMuted && <MicOffIcon size={13} className="text-rose-400" />}
            </div>
          </div>

          {/* Local Video Tile */}
          <div className="relative w-full h-full min-h-[260px] md:min-h-[420px] rounded-2xl overflow-hidden flex items-center justify-center border" style={{ background: "rgba(17,19,32,0.9)", borderColor: "rgba(255,255,255,0.08)" }}>
            {/* HTML Video Element - Always kept rendered in DOM */}
            <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />

            {/* Overlay Placeholder if local camera off */}
            {(isVideoOff || !localStream) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-slate-950/90 backdrop-blur-md">
                <div className="w-20 h-20 rounded-full mb-3 flex items-center justify-center border border-teal-500/30 bg-teal-500/10">
                  <img src={authUser?.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${authUser?._id}`} alt="You" className="w-16 h-16 rounded-full object-cover" />
                </div>
                <p className="text-sm font-semibold text-white">You ({authUser?.fullName?.split(" ")[0]})</p>
                <p className="text-xs text-slate-400 mt-1">Your camera is off</p>
              </div>
            )}

            <div className="absolute top-3 left-3 px-3 py-1.5 rounded-xl glass-dark border border-white/10 flex items-center gap-2">
              <span className="text-xs font-semibold text-white">You</span>
              {isAudioMuted && <MicOffIcon size={13} className="text-rose-400" />}
            </div>
          </div>
        </div>

        {/* Side In-Call Chat Drawer */}
        {showChatDrawer && (
          <div className="w-80 rounded-2xl flex flex-col glass-dark border border-white/10 overflow-hidden flex-shrink-0">
            <div className="p-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <MessageSquareIcon size={14} className="text-purple-400" /> Live Call Notes
              </span>
              <button onClick={() => setShowChatDrawer(false)} className="p-1 rounded-lg text-slate-400 hover:text-white">
                <XIcon size={14} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 scrollbar-thin text-xs">
              {chatMessages.length === 0 ? (
                <p className="text-center text-slate-500 py-12">No in-call notes yet. Type below to share notes!</p>
              ) : (
                chatMessages.map((msg, i) => (
                  <div key={i} className={`p-2.5 rounded-xl border ${msg.senderId === authUser?._id ? "bg-purple-900/40 border-purple-500/30 ml-4" : "bg-slate-800/80 border-white/10 mr-4"}`}>
                    <p className="text-slate-200">{msg.text}</p>
                    <span className="text-[10px] text-slate-400 block text-right mt-1">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendInCallMessage} className="p-2 border-t border-white/10 flex gap-2">
              <input type="text" value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="Type a note..." className="flex-1 px-3 py-2 rounded-xl text-xs outline-none bg-slate-900 border border-white/10 text-white" />
              <button type="submit" className="p-2 rounded-xl bg-purple-600 text-white">
                <SendIcon size={14} />
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Floating Bottom Controls */}
      <footer className="relative z-10 flex items-center justify-center gap-3 py-3 px-6 rounded-2xl glass-dark border border-white/10 max-w-xl mx-auto w-full">
        <button onClick={toggleAudio} className={`p-3 rounded-xl transition-all ${isAudioMuted ? "bg-rose-500/20 text-rose-400 border border-rose-500/40" : "bg-white/5 text-slate-200 border border-white/10 hover:bg-white/10"}`} title={isAudioMuted ? "Unmute Mic" : "Mute Mic"}>
          {isAudioMuted ? <MicOffIcon size={18} /> : <MicIcon size={18} />}
        </button>

        <button onClick={toggleVideo} className={`p-3 rounded-xl transition-all ${isVideoOff ? "bg-rose-500/20 text-rose-400 border border-rose-500/40" : "bg-white/5 text-slate-200 border border-white/10 hover:bg-white/10"}`} title={isVideoOff ? "Turn On Camera" : "Turn Off Camera"}>
          {isVideoOff ? <VideoOffIcon size={18} /> : <VideoIcon size={18} />}
        </button>

        <button onClick={() => setShowChatDrawer(!showChatDrawer)} className={`p-3 rounded-xl transition-all ${showChatDrawer ? "bg-purple-500/20 text-purple-400 border border-purple-500/40" : "bg-white/5 text-slate-200 border border-white/10 hover:bg-white/10"}`} title="In-Call Notes">
          <MessageSquareIcon size={18} />
        </button>

        <button onClick={() => setShowReportModal(true)} className="p-3 rounded-xl bg-white/5 text-slate-300 border border-white/10 hover:bg-rose-500/20 hover:text-rose-400 transition-all" title="Report User">
          <ShieldAlertIcon size={18} />
        </button>

        <button onClick={handleEndCall} className="px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-600/30">
          <PhoneOffIcon size={16} /> End Call
        </button>
      </footer>

      {/* Post Call Rating & Add Friend Modal */}
      {showPostCallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md p-6 rounded-3xl glass-dark border border-white/10 text-center animate-scale-up">
            <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center bg-purple-500/20 border border-purple-500/40 text-purple-400">
              <CheckCircleIcon size={32} />
            </div>
            <h2 className="text-xl font-bold text-white mb-1" style={{ fontFamily: "'Outfit', sans-serif" }}>
              Call Ended
            </h2>
            <p className="text-xs text-slate-400 mb-6">
              How was your conversation with {activePartner?.fullName || "your partner"}?
            </p>

            {/* Star Rating */}
            <div className="flex justify-center gap-2 mb-6">
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star} onClick={() => setRating(star)} className="p-1 text-amber-400 transition-transform hover:scale-110">
                  <StarIcon size={28} className={star <= rating ? "fill-amber-400" : "opacity-30"} />
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {activePartnerId && !hasSentFriendReq && (
                <button onClick={handleSendFriendRequest} className="w-full py-3 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-cyan-600 hover:opacity-90">
                  <UserPlusIcon size={16} /> Add {activePartner?.fullName?.split(" ")[0]} as Friend
                </button>
              )}
              {hasSentFriendReq && (
                <p className="text-xs text-emerald-400 font-semibold py-2">Friend request sent!</p>
              )}
              <button onClick={() => navigate("/")} className="w-full py-3 rounded-xl text-xs font-semibold text-slate-300 bg-white/5 border border-white/10 hover:bg-white/10">
                Back to Home
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report User Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md p-6 rounded-3xl glass-dark border border-white/10 animate-scale-up">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldAlertIcon size={18} className="text-rose-400" /> Report User
              </h2>
              <button onClick={() => setShowReportModal(false)} className="p-1 rounded-lg text-slate-400 hover:text-white">
                <XIcon size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitReport} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Reason</label>
                <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full p-2.5 rounded-xl text-xs bg-slate-900 border border-white/10 text-white outline-none">
                  {REPORT_REASONS.map((r) => (
                    <option key={r.id} value={r.id}>{r.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Details (Optional)</label>
                <textarea value={reportDescription} onChange={(e) => setReportDescription(e.target.value)} placeholder="Provide additional details..." rows={3} className="w-full p-2.5 rounded-xl text-xs bg-slate-900 border border-white/10 text-white outline-none resize-none" />
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowReportModal(false)} className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-slate-300 bg-white/5 border border-white/10">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmittingReport} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-500">
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CallPage;
