import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { useSocket } from "../contexts/SocketContext";
import useAuthUser from "../hooks/useAuthUser";
import {
  ZapIcon,
  VideoIcon,
  MicIcon,
  XIcon,
  SparklesIcon,
  GlobeIcon,
  CheckCircleIcon,
} from "lucide-react";
import toast from "react-hot-toast";

const QuickMatchPage = () => {
  const navigate = useNavigate();
  const { authUser } = useAuthUser();
  const { socket, isConnected } = useSocket();

  const [mode, setMode] = useState("video"); // "video" | "audio"
  const [isSearching, setIsSearching] = useState(false);
  const [searchTime, setSearchTime] = useState(0);

  // Timer counter during search
  useEffect(() => {
    let interval = null;
    if (isSearching) {
      interval = setInterval(() => setSearchTime((t) => t + 1), 1000);
    } else {
      setSearchTime(0);
    }
    return () => clearInterval(interval);
  }, [isSearching]);

  // Listen for MATCH_FOUND socket event
  useEffect(() => {
    if (!socket) return;

    const handleMatchFound = ({ sessionId, role, partner }) => {
      setIsSearching(false);
      toast.success(`Match found! Connected with ${partner?.fullName || "a partner"}`);
      navigate(`/call/${sessionId}`, {
        state: { role, partner },
      });
    };

    socket.on("MATCH_FOUND", handleMatchFound);

    return () => {
      socket.off("MATCH_FOUND", handleMatchFound);
    };
  }, [socket, navigate]);

  const handleStartSearch = () => {
    if (!socket || !isConnected) {
      toast.error("Not connected to live server. Please check your connection.");
      return;
    }

    setIsSearching(true);

    socket.emit(
      "JOIN_MATCHMAKING",
      {
        mode,
        nativeLanguage: authUser?.nativeLanguage,
        learningLanguage: authUser?.learningLanguage,
      },
      (res) => {
        if (!res?.success) {
          setIsSearching(false);
          toast.error(res?.message || "Failed to join queue");
        }
      }
    );
  };

  const handleCancelSearch = () => {
    if (!socket) return;
    socket.emit("LEAVE_MATCHMAKING", () => {
      setIsSearching(false);
      toast.success("Match search cancelled");
    });
  };

  const formatTimer = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden"
      style={{ background: "#0b0d17" }}
    >
      {/* Ambient glowing blobs */}
      <div
        className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[500px] h-[500px] rounded-full opacity-15 pointer-events-none blur-3xl animate-pulse-slow"
        style={{ background: "radial-gradient(circle, #7c3aed, transparent)" }}
      />
      <div
        className="absolute bottom-10 right-10 w-72 h-72 rounded-full opacity-10 pointer-events-none blur-3xl"
        style={{ background: "radial-gradient(circle, #0891b2, transparent)" }}
      />

      <div className="relative z-10 max-w-lg w-full text-center">
        {!isSearching ? (
          /* Ready to Match State */
          <div className="animate-fade-in">
            {/* Header Icon */}
            <div
              className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6"
              style={{
                background: "linear-gradient(135deg, #7c3aed, #0891b2)",
                boxShadow: "0 0 60px rgba(124,58,237,0.4)",
              }}
            >
              <ZapIcon size={36} className="text-white" />
            </div>

            <h1
              className="text-3xl font-bold mb-3"
              style={{ fontFamily: "'Outfit', sans-serif", color: "#f0f4ff" }}
            >
              Quick Match
            </h1>
            <p className="text-sm mb-8" style={{ color: "rgba(240,244,255,0.55)" }}>
              Get instantly matched with a language partner for a live 1-on-1 practice session.
            </p>

            {/* Mode selection */}
            <div className="grid grid-cols-2 gap-4 mb-8">
              <button
                type="button"
                onClick={() => setMode("video")}
                className="p-5 rounded-2xl text-left transition-all duration-200"
                style={{
                  background: mode === "video" ? "rgba(124,58,237,0.15)" : "rgba(255,255,255,0.03)",
                  border: mode === "video" ? "2px solid #7c3aed" : "1px solid rgba(255,255,255,0.08)",
                  boxShadow: mode === "video" ? "0 0 30px rgba(124,58,237,0.2)" : "none",
                }}
              >
                <VideoIcon size={24} className="mb-3" style={{ color: mode === "video" ? "#a78bfa" : "rgba(240,244,255,0.4)" }} />
                <p className="font-bold text-sm" style={{ color: "#f0f4ff" }}>Video Call</p>
                <p className="text-xs mt-0.5" style={{ color: "rgba(240,244,255,0.45)" }}>Face-to-face practice</p>
              </button>

              <button
                type="button"
                onClick={() => setMode("audio")}
                className="p-5 rounded-2xl text-left transition-all duration-200"
                style={{
                  background: mode === "audio" ? "rgba(8,145,178,0.15)" : "rgba(255,255,255,0.03)",
                  border: mode === "audio" ? "2px solid #0891b2" : "1px solid rgba(255,255,255,0.08)",
                  boxShadow: mode === "audio" ? "0 0 30px rgba(8,145,178,0.2)" : "none",
                }}
              >
                <MicIcon size={24} className="mb-3" style={{ color: mode === "audio" ? "#67e8f9" : "rgba(240,244,255,0.4)" }} />
                <p className="font-bold text-sm" style={{ color: "#f0f4ff" }}>Voice Only</p>
                <p className="text-xs mt-0.5" style={{ color: "rgba(240,244,255,0.45)" }}>Audio conversation</p>
              </button>
            </div>

            {/* Match info card */}
            <div
              className="p-4 rounded-2xl mb-8 flex items-center justify-between"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <div className="flex items-center gap-3 text-left">
                <GlobeIcon size={20} style={{ color: "#a78bfa" }} />
                <div>
                  <p className="text-xs font-semibold" style={{ color: "#f0f4ff" }}>Your Language Profile</p>
                  <p className="text-xs" style={{ color: "rgba(240,244,255,0.45)" }}>
                    Native: <span className="capitalize text-white">{authUser?.nativeLanguage || "English"}</span> → Learning: <span className="capitalize text-white">{authUser?.learningLanguage || "Spanish"}</span>
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-lg" style={{ background: "rgba(124,58,237,0.15)", color: "#a78bfa" }}>
                {authUser?.languageLevel || "A1"}
              </span>
            </div>

            {/* Start Search Button */}
            <button
              onClick={handleStartSearch}
              className="w-full py-4 rounded-2xl font-bold text-base text-white transition-all duration-300 flex items-center justify-center gap-2"
              style={{
                background: "linear-gradient(135deg, #7c3aed, #0891b2)",
                boxShadow: "0 4px 25px rgba(124,58,237,0.4)",
              }}
            >
              <SparklesIcon size={18} />
              Start Quick Match
            </button>
          </div>
        ) : (
          /* Searching Radar State */
          <div className="animate-fade-in py-8">
            {/* Animated Radar Rings */}
            <div className="relative w-44 h-44 mx-auto mb-8 flex items-center justify-center">
              <div
                className="absolute inset-0 rounded-full animate-ping opacity-25"
                style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}
              />
              <div
                className="absolute w-32 h-32 rounded-full animate-pulse opacity-40"
                style={{ border: "2px solid #7c3aed" }}
              />
              <div
                className="w-20 h-20 rounded-2xl flex items-center justify-center relative z-10"
                style={{
                  background: "linear-gradient(135deg, #7c3aed, #0891b2)",
                  boxShadow: "0 0 50px rgba(124,58,237,0.5)",
                }}
              >
                <ZapIcon size={32} className="text-white animate-spin-slow" />
              </div>
            </div>

            <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Outfit', sans-serif", color: "#f0f4ff" }}>
              Searching for a Partner...
            </h2>
            <p className="text-sm mb-6" style={{ color: "rgba(240,244,255,0.5)" }}>
              Matching with native <span className="capitalize font-semibold text-white">{authUser?.learningLanguage}</span> speakers
            </p>

            {/* Searching timer */}
            <div
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold mb-8"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "#a78bfa" }}
            >
              <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
              Time elapsed: {formatTimer(searchTime)}
            </div>

            {/* Cancel Button */}
            <button
              onClick={handleCancelSearch}
              className="w-full py-3.5 rounded-2xl font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2"
              style={{
                background: "rgba(239,68,68,0.1)",
                border: "1px solid rgba(239,68,68,0.3)",
                color: "#f87171",
              }}
            >
              <XIcon size={16} />
              Cancel Search
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default QuickMatchPage;
