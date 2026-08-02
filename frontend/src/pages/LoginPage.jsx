import { useState } from "react";
import { Link } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { login } from "../lib/api";
import { ZapIcon, MailIcon, LockIcon, EyeIcon, EyeOffIcon, ChromeIcon } from "lucide-react";

const getBackendUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL;
  if (import.meta.env.VITE_BACKEND_URL) return import.meta.env.VITE_BACKEND_URL;
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL.replace(/\/api\/?$/, "");
  return import.meta.env.MODE === "development" ? "http://localhost:5001" : window.location.origin;
};

const BACKEND_URL = getBackendUrl();

const LoginPage = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPwd, setShowPwd] = useState(false);

  const { mutate, isPending } = useMutation({
    mutationFn: login,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["authUser"] });
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Login failed");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    mutate(form);
  };

  return (
    <div
      className="min-h-screen flex"
      style={{
        background: "#0b0d17",
        backgroundImage:
          "radial-gradient(at 10% 20%, rgba(124,58,237,0.2) 0, transparent 40%), radial-gradient(at 90% 80%, rgba(8,145,178,0.15) 0, transparent 40%)",
      }}
    >
      {/* Left — Decorative Panel (hidden on mobile) */}
      <div className="hidden lg:flex w-1/2 flex-col items-center justify-center p-12 relative overflow-hidden">
        {/* Animated blobs */}
        <div
          className="absolute top-20 left-20 w-72 h-72 rounded-full opacity-20 animate-blob"
          style={{ background: "radial-gradient(circle, #7c3aed, transparent)", filter: "blur(40px)" }}
        />
        <div
          className="absolute bottom-20 right-20 w-56 h-56 rounded-full opacity-15 animate-blob"
          style={{ background: "radial-gradient(circle, #0891b2, transparent)", filter: "blur(40px)", animationDelay: "4s" }}
        />

        <div className="relative z-10 text-center">
          <div
            className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 animate-float"
            style={{
              background: "linear-gradient(135deg, #7c3aed, #0891b2)",
              boxShadow: "0 0 60px rgba(124,58,237,0.4)",
            }}
          >
            <ZapIcon size={36} className="text-white" />
          </div>

          <h1
            className="text-5xl font-bold mb-4"
            style={{
              fontFamily: "'Outfit', sans-serif",
              background: "linear-gradient(135deg, #a78bfa, #67e8f9)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            LingoLive
          </h1>
          <p className="text-xl mb-8" style={{ color: "rgba(240,244,255,0.6)" }}>
            Connect. Practice. Fluency.
          </p>

          {/* Feature highlights */}
          <div className="space-y-4 text-left max-w-sm mx-auto">
            {[
              { emoji: "🎙️", text: "Live voice & video with native speakers" },
              { emoji: "🌏", text: "Join language rooms with global learners" },
              { emoji: "💬", text: "Persistent chat with your language friends" },
              { emoji: "⚡", text: "Smart matching by language & level" },
            ].map(({ emoji, text }) => (
              <div
                key={text}
                className="flex items-center gap-3 p-3 rounded-xl"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}
              >
                <span className="text-xl">{emoji}</span>
                <span className="text-sm" style={{ color: "rgba(240,244,255,0.7)" }}>{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right — Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}
            >
              <ZapIcon size={20} className="text-white" />
            </div>
            <span
              className="text-2xl font-bold"
              style={{
                fontFamily: "'Outfit', sans-serif",
                background: "linear-gradient(135deg, #a78bfa, #67e8f9)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              LingoLive
            </span>
          </div>

          <div
            className="p-8 rounded-2xl"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.08)",
              backdropFilter: "blur(16px)",
            }}
          >
            <h2 className="text-2xl font-bold text-white mb-1" style={{ fontFamily: "'Outfit', sans-serif" }}>
              Welcome back
            </h2>
            <p className="text-sm mb-8" style={{ color: "rgba(240,244,255,0.5)" }}>
              Sign in to continue your language journey
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Email */}
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(240,244,255,0.6)" }}>
                  Email address
                </label>
                <div className="relative">
                  <MailIcon
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2"
                    style={{ color: "rgba(240,244,255,0.35)" }}
                  />
                  <input
                    id="login-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 rounded-xl text-sm outline-none transition-all duration-200"
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid rgba(255,255,255,0.08)",
                      color: "#f0f4ff",
                    }}
                    placeholder="you@example.com"
                    required
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = "rgba(124,58,237,0.6)";
                      e.currentTarget.style.boxShadow = "0 0 0 3px rgba(124,58,237,0.1)";
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
                      e.currentTarget.style.boxShadow = "none";
                    }}
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(240,244,255,0.6)" }}>
                  Password
                </label>
                <div className="relative">
                  <LockIcon
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2"
                    style={{ color: "rgba(240,244,255,0.35)" }}
                  />
                  <input
                    id="login-password"
                    type={showPwd ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full pl-10 pr-11 py-3 rounded-xl text-sm outline-none transition-all duration-200"
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid rgba(255,255,255,0.08)",
                      color: "#f0f4ff",
                    }}
                    placeholder="Min. 6 characters"
                    required
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = "rgba(124,58,237,0.6)";
                      e.currentTarget.style.boxShadow = "0 0 0 3px rgba(124,58,237,0.1)";
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
                      e.currentTarget.style.boxShadow = "none";
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2"
                    style={{ color: "rgba(240,244,255,0.35)" }}
                  >
                    {showPwd ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                  </button>
                </div>
              </div>

              {/* Submit */}
              <button
                id="login-submit"
                type="submit"
                disabled={isPending}
                className="w-full py-3 rounded-xl font-semibold text-sm text-white transition-all duration-200 mt-2"
                style={{
                  background: isPending ? "rgba(124,58,237,0.5)" : "linear-gradient(135deg, #7c3aed, #0891b2)",
                  boxShadow: isPending ? "none" : "0 4px 15px rgba(124,58,237,0.3)",
                }}
              >
                {isPending ? (
                  <span className="flex items-center justify-center gap-2">
                    <span
                      className="w-4 h-4 rounded-full animate-spin"
                      style={{ border: "2px solid rgba(255,255,255,0.3)", borderTop: "2px solid white" }}
                    />
                    Signing in...
                  </span>
                ) : (
                  "Sign in"
                )}
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3 my-4">
                <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.08)" }} />
                <span className="text-xs" style={{ color: "rgba(240,244,255,0.35)" }}>
                  or
                </span>
                <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.08)" }} />
              </div>

              {/* Google OAuth */}
              <a
                id="login-google"
                href={`${BACKEND_URL}/api/auth/google`}
                className="w-full flex items-center justify-center gap-3 py-3 rounded-xl font-medium text-sm transition-all duration-200"
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  color: "rgba(240,244,255,0.8)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "rgba(255,255,255,0.08)";
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "rgba(255,255,255,0.05)";
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
                }}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Continue with Google
              </a>
            </form>

            <p className="text-center text-sm mt-6" style={{ color: "rgba(240,244,255,0.45)" }}>
              Don't have an account?{" "}
              <Link
                to="/signup"
                className="font-semibold"
                style={{ color: "#a78bfa" }}
              >
                Sign up for free
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
