import { ZapIcon } from "lucide-react";

const PageLoader = () => {
  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-center z-50"
      style={{ background: "#0b0d17" }}
    >
      {/* Ambient glow blobs */}
      <div
        className="absolute top-1/4 left-1/4 w-64 h-64 rounded-full opacity-20 blur-3xl pointer-events-none"
        style={{ background: "radial-gradient(circle, #7c3aed, transparent)" }}
      />
      <div
        className="absolute bottom-1/4 right-1/4 w-48 h-48 rounded-full opacity-15 blur-3xl pointer-events-none"
        style={{ background: "radial-gradient(circle, #0891b2, transparent)" }}
      />

      {/* Logo spinner */}
      <div className="relative mb-6">
        {/* Spinning ring */}
        <div
          className="w-16 h-16 rounded-full animate-spin"
          style={{
            border: "2px solid rgba(124,58,237,0.2)",
            borderTop: "2px solid #7c3aed",
          }}
        />
        {/* Center icon */}
        <div
          className="absolute inset-0 flex items-center justify-center"
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}
          >
            <ZapIcon size={18} className="text-white" />
          </div>
        </div>
      </div>

      {/* Brand name */}
      <span
        className="text-xl font-bold"
        style={{
          fontFamily: "'Outfit', sans-serif",
          background: "linear-gradient(135deg, #a78bfa, #67e8f9)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
        }}
      >
        LingoLive
      </span>
      <p
        className="text-sm mt-1"
        style={{ color: "rgba(240,244,255,0.4)" }}
      >
        Loading your experience...
      </p>
    </div>
  );
};

export default PageLoader;
