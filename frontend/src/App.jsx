import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { Toaster } from "react-hot-toast";

import PageLoader from "./components/PageLoader.jsx";
import Layout from "./components/Layout.jsx";
import useAuthUser from "./hooks/useAuthUser.js";
import { SocketProvider } from "./contexts/SocketContext.jsx";

// Eager-loaded (critical path)
import LoginPage from "./pages/LoginPage.jsx";
import SignUpPage from "./pages/SignUpPage.jsx";
import OnboardingPage from "./pages/OnboardingPage.jsx";
import HomePage from "./pages/HomePage.jsx";

// Lazy-loaded (code-split for performance)
const FriendsPage = lazy(() => import("./pages/FriendsPage.jsx"));
const ChatPage = lazy(() => import("./pages/ChatPage.jsx"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage.jsx"));
const EditProfilePage = lazy(() => import("./pages/EditProfilePage.jsx"));
const QuickMatchPage = lazy(() => import("./pages/QuickMatchPage.jsx"));
const VoiceRoomsPage = lazy(() => import("./pages/VoiceRoomsPage.jsx"));
const VoiceRoomCallPage = lazy(() => import("./pages/VoiceRoomCallPage.jsx"));
const CallPage = lazy(() => import("./pages/CallPage.jsx"));

const App = () => {
  const { authUser, isLoading } = useAuthUser();

  if (isLoading) return <PageLoader />;

  const isAuthenticated = Boolean(authUser);
  const isOnboarded = authUser?.isOnboarded;

  return (
    <SocketProvider authUser={authUser}>
      <div style={{ background: "#0b0d17", minHeight: "100vh" }}>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public routes */}
            <Route
              path="/login"
              element={!isAuthenticated ? <LoginPage /> : <Navigate to={isOnboarded ? "/" : "/onboarding"} replace />}
            />
            <Route
              path="/signup"
              element={!isAuthenticated ? <SignUpPage /> : <Navigate to={isOnboarded ? "/" : "/onboarding"} replace />}
            />

            {/* Onboarding */}
            <Route
              path="/onboarding"
              element={
                isAuthenticated
                  ? !isOnboarded
                    ? <OnboardingPage />
                    : <Navigate to="/" replace />
                  : <Navigate to="/login" replace />
              }
            />

            {/* Protected routes — with sidebar layout */}
            <Route
              path="/"
              element={
                isAuthenticated && isOnboarded
                  ? <Layout showSidebar={true}><HomePage /></Layout>
                  : <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} replace />
              }
            />
            <Route
              path="/friends"
              element={
                isAuthenticated && isOnboarded
                  ? <Layout showSidebar={true}><FriendsPage /></Layout>
                  : <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} replace />
              }
            />
            <Route
              path="/notifications"
              element={
                isAuthenticated && isOnboarded
                  ? <Layout showSidebar={true}><NotificationsPage /></Layout>
                  : <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} replace />
              }
            />
            <Route
              path="/profile/edit"
              element={
                isAuthenticated && isOnboarded
                  ? <Layout showSidebar={true}><EditProfilePage /></Layout>
                  : <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} replace />
              }
            />
            <Route
              path="/quick-match"
              element={
                isAuthenticated && isOnboarded
                  ? <Layout showSidebar={true}><QuickMatchPage /></Layout>
                  : <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} replace />
              }
            />
            <Route
              path="/voice-rooms"
              element={
                isAuthenticated && isOnboarded
                  ? <Layout showSidebar={true}><VoiceRoomsPage /></Layout>
                  : <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} replace />
              }
            />
            <Route
              path="/voice-rooms/:roomId"
              element={
                isAuthenticated && isOnboarded
                  ? <VoiceRoomCallPage />
                  : <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} replace />
              }
            />

            {/* Chat — sidebar hidden when viewing a conversation */}
            <Route
              path="/chat"
              element={
                isAuthenticated && isOnboarded
                  ? <Layout showSidebar={true}><ChatPage /></Layout>
                  : <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} replace />
              }
            />
            <Route
              path="/chat/:userId"
              element={
                isAuthenticated && isOnboarded
                  ? <Layout showSidebar={true}><ChatPage /></Layout>
                  : <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} replace />
              }
            />

            {/* Full-screen call — no layout */}
            <Route
              path="/call/:sessionId"
              element={
                isAuthenticated && isOnboarded
                  ? <CallPage />
                  : <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} replace />
              }
            />

            {/* 404 fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>

        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: "#111320",
              color: "#f0f4ff",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "12px",
              fontSize: "13px",
              boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
            },
            success: {
              iconTheme: { primary: "#34d399", secondary: "#0b0d17" },
            },
            error: {
              iconTheme: { primary: "#f87171", secondary: "#0b0d17" },
            },
          }}
        />
      </div>
    </SocketProvider>
  );
};

export default App;
