import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import useAuthUser from "../hooks/useAuthUser";
import { useSocket } from "../contexts/SocketContext";
import {
  HomeIcon,
  UsersIcon,
  MessageSquareIcon,
  BellIcon,
  UserCircleIcon,
  MicIcon,
  ZapIcon,
  LogOutIcon,
  AlertTriangleIcon,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { logout } from "../lib/api";
import toast from "react-hot-toast";

const NAV_ITEMS = [
  { to: "/", icon: HomeIcon, label: "Discover" },
  { to: "/quick-match", icon: ZapIcon, label: "Quick Match" },
  { to: "/voice-rooms", icon: MicIcon, label: "Rooms" },
  { to: "/friends", icon: UsersIcon, label: "Friends" },
  { to: "/chat", icon: MessageSquareIcon, label: "Messages" },
  { to: "/notifications", icon: BellIcon, label: "Notifications" },
  { to: "/profile/edit", icon: UserCircleIcon, label: "Profile" },
];

const Sidebar = () => {
  const { authUser } = useAuthUser();
  const { isConnected } = useSocket();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const { mutate: logoutMutation, isPending: loggingOut } = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["authUser"] });
      toast.success("Logged out successfully");
      setShowLogoutModal(false);
      navigate("/login", { replace: true });
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to log out");
    },
  });

  return (
    <>
      <aside
        className="w-64 hidden lg:flex flex-col h-screen sticky top-0 border-r"
        style={{
          background: "rgba(11,13,23,0.95)",
          backdropFilter: "blur(20px)",
          borderColor: "rgba(255,255,255,0.06)",
        }}
      >
        {/* Logo */}
        <div className="p-6 pb-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <Link to="/" className="flex items-center gap-3 group">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}
            >
              <ZapIcon size={18} className="text-white" />
            </div>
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
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto scrollbar-hide">
          {NAV_ITEMS.map(({ to, icon: Icon, label }) => {
            const isActive = location.pathname === to || (to !== "/" && location.pathname.startsWith(to));
            return (
              <Link
                key={to}
                to={to}
                className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 group"
                style={{
                  color: isActive ? "#a78bfa" : "rgba(240,244,255,0.55)",
                  background: isActive ? "rgba(124,58,237,0.12)" : "transparent",
                  borderLeft: isActive ? "2px solid #7c3aed" : "2px solid transparent",
                }}
              >
                <Icon size={18} className="flex-shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Connection status */}
        <div className="px-4 pb-2">
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs"
            style={{
              background: "rgba(255,255,255,0.03)",
              color: isConnected ? "#34d399" : "rgba(240,244,255,0.4)",
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: isConnected ? "#34d399" : "#6b7280" }} />
            {isConnected ? "Live" : "Offline"}
          </div>
        </div>

        {/* User profile section */}
        <div className="p-4" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-3">
            <div className="relative flex-shrink-0">
              <img
                src={authUser?.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=default`}
                alt="Avatar"
                className="w-9 h-9 rounded-xl object-cover"
                style={{ border: "1px solid rgba(124,58,237,0.3)" }}
              />
              <span
                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2"
                style={{
                  background: "#34d399",
                  borderColor: "var(--bg-primary, #0b0d17)",
                }}
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{authUser?.fullName || "User"}</p>
              <p className="text-xs truncate" style={{ color: "rgba(240,244,255,0.4)" }}>
                @{authUser?.username || "user"}
              </p>
            </div>
            <button
              onClick={() => setShowLogoutModal(true)}
              className="p-2 rounded-lg transition-colors duration-200 flex-shrink-0 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
              title="Logout"
            >
              <LogOutIcon size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-sm p-6 rounded-2xl glass-dark border border-rose-500/30 text-center space-y-4" style={{ background: "rgba(17,19,32,0.98)" }}>
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangleIcon size={24} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Log Out Confirmation</h3>
              <p className="text-xs text-slate-400 mt-1">
                Are you sure you want to log out of your LingoLive account?
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-slate-300 border border-white/10 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                onClick={() => logoutMutation()}
                disabled={loggingOut}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-600/30"
              >
                {loggingOut ? "Logging Out..." : "Confirm Logout"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
