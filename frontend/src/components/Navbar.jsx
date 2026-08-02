import { Link, useLocation } from "react-router";
import useAuthUser from "../hooks/useAuthUser";
import { BellIcon, MessageSquareIcon, ZapIcon, UsersIcon, HomeIcon, MicIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getUnreadNotificationCount } from "../lib/api";

const MOBILE_NAV = [
  { to: "/", icon: HomeIcon },
  { to: "/quick-match", icon: ZapIcon },
  { to: "/voice-rooms", icon: MicIcon },
  { to: "/chat", icon: MessageSquareIcon },
  { to: "/notifications", icon: BellIcon },
];

const Navbar = () => {
  const { authUser } = useAuthUser();
  const location = useLocation();

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ["unreadNotifications"],
    queryFn: getUnreadNotificationCount,
    enabled: !!authUser,
    refetchInterval: 30000, // Refresh every 30s
  });

  return (
    <>
      {/* Desktop top bar — only shows on small screens that have no sidebar */}
      <header
        className="lg:hidden sticky top-0 z-40 flex items-center justify-between px-4 py-3"
        style={{
          background: "rgba(11,13,23,0.9)",
          backdropFilter: "blur(16px)",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <Link to="/" className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #7c3aed, #0891b2)" }}
          >
            <ZapIcon size={14} className="text-white" />
          </div>
          <span
            className="text-base font-bold"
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

        <div className="flex items-center gap-2">
          <Link to="/notifications" className="relative p-2 rounded-xl" style={{ color: "rgba(240,244,255,0.6)" }}>
            <BellIcon size={20} />
            {unreadCount > 0 && (
              <span
                className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full text-xs font-bold flex items-center justify-center"
                style={{ background: "#7c3aed", color: "white", fontSize: "10px" }}
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Link>
          <Link to="/profile/edit">
            <img
              src={authUser?.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=default`}
              alt="Avatar"
              className="w-8 h-8 rounded-xl object-cover"
              style={{ border: "1px solid rgba(124,58,237,0.3)" }}
            />
          </Link>
        </div>
      </header>

      {/* Mobile bottom nav */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around px-2 py-3"
        style={{
          background: "rgba(11,13,23,0.95)",
          backdropFilter: "blur(20px)",
          borderTop: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        {MOBILE_NAV.map(({ to, icon: Icon }) => {
          const isActive = location.pathname === to || (to !== "/" && location.pathname.startsWith(to));
          return (
            <Link
              key={to}
              to={to}
              className="flex flex-col items-center p-2 rounded-xl transition-all duration-200 relative"
              style={{ color: isActive ? "#a78bfa" : "rgba(240,244,255,0.4)" }}
            >
              <Icon size={22} />
              {isActive && (
                <span
                  className="absolute bottom-0 w-1 h-1 rounded-full"
                  style={{ background: "#7c3aed" }}
                />
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
};

export default Navbar;
