import { useState, useRef, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import toast from "react-hot-toast";
import useAuthUser from "../hooks/useAuthUser";
import { updateUserProfile, logout } from "../lib/api";
import { LANGUAGES } from "../constants/index.js";
import {
  MapPinIcon,
  ShuffleIcon,
  SaveIcon,
  UserIcon,
  ArrowLeftIcon,
  LogOutIcon,
  AlertTriangleIcon,
  UploadIcon,
  CameraIcon,
  XIcon,
  CheckIcon,
} from "lucide-react";

const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const EditProfilePage = () => {
  const { authUser } = useAuthUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [cameraStream, setCameraStream] = useState(null);

  const fileInputRef = useRef(null);
  const cameraVideoRef = useRef(null);
  const canvasRef = useRef(null);

  const [formState, setFormState] = useState({
    fullName: authUser?.fullName || "",
    username: authUser?.username || "",
    bio: authUser?.bio || "",
    nativeLanguage: authUser?.nativeLanguage || "",
    learningLanguage: authUser?.learningLanguage || "",
    languageLevel: authUser?.languageLevel || "A1",
    location: authUser?.location || "",
    profilePic: authUser?.profilePic || "",
  });

  const { mutate: profileMutation, isPending } = useMutation({
    mutationFn: updateUserProfile,
    onSuccess: () => {
      toast.success("Profile updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["authUser"] });
      navigate("/", { replace: true });
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "Failed to update profile");
    },
  });

  const { mutate: logoutMutation, isPending: loggingOut } = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      toast.success("Logged out successfully");
      queryClient.invalidateQueries({ queryKey: ["authUser"] });
      navigate("/login", { replace: true });
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to log out");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    profileMutation(formState);
  };

  // 1. Device File Upload Handler
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size must be less than 5MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setFormState((prev) => ({ ...prev, profilePic: event.target.result }));
      toast.success("Photo uploaded successfully!");
    };
    reader.readAsDataURL(file);
  };

  // 2. Camera Photo Capture Handlers
  const handleOpenCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      setCameraStream(stream);
      setShowCameraModal(true);
    } catch (err) {
      toast.error("Could not access camera device.");
    }
  };

  useEffect(() => {
    if (showCameraModal && cameraVideoRef.current && cameraStream) {
      cameraVideoRef.current.srcObject = cameraStream;
      cameraVideoRef.current.play().catch(() => {});
    }
  }, [showCameraModal, cameraStream]);

  const handleCapturePhoto = () => {
    if (!cameraVideoRef.current || !canvasRef.current) return;

    const video = cameraVideoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const photoDataUrl = canvas.toDataURL("image/png");
    setFormState((prev) => ({ ...prev, profilePic: photoDataUrl }));
    handleCloseCamera();
    toast.success("Camera photo captured!");
  };

  const handleCloseCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      setCameraStream(null);
    }
    setShowCameraModal(false);
  };

  // 3. Random Avatar Generator
  const handleRandomAvatar = () => {
    const idx = Math.floor(Math.random() * 100) + 1;
    const randomAvatar = `https://api.dicebear.com/9.x/bottts/svg?seed=${idx}`;
    setFormState((prev) => ({ ...prev, profilePic: randomAvatar }));
    toast.success("New robot avatar generated!");
  };

  const inputStyle = {
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.12)",
    color: "#f0f4ff",
  };

  const selectStyle = {
    background: "#111320",
    border: "1px solid rgba(255,255,255,0.15)",
    color: "#ffffff",
    borderRadius: "12px",
    padding: "12px 16px",
    fontSize: "14px",
    outline: "none",
    width: "100%",
    cursor: "pointer",
  };

  return (
    <div className="min-h-screen p-6" style={{ background: "#0b0d17" }}>
      {/* Hidden File Input for Device Upload */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Hidden Canvas for Camera Capture */}
      <canvas ref={canvasRef} className="hidden" />

      <div className="max-w-2xl mx-auto">
        {/* Header with back button & logout */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="p-2 rounded-xl transition-colors duration-200"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(240,244,255,0.6)" }}
            >
              <ArrowLeftIcon size={18} />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-white" style={{ fontFamily: "'Outfit', sans-serif" }}>
                Edit Profile
              </h1>
              <p className="text-xs text-slate-400">
                Update your account details, picture, and language preferences
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowLogoutModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 transition-all"
          >
            <LogOutIcon size={16} /> Log Out
          </button>
        </div>

        <div
          className="p-8 rounded-2xl"
          style={{
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
            backdropFilter: "blur(20px)",
          }}
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Avatar upload section */}
            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="relative group">
                <img
                  src={formState.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${authUser?._id}`}
                  alt="Profile Preview"
                  className="w-28 h-28 rounded-2xl object-cover border-2 border-purple-500/50 shadow-xl"
                />
              </div>

              {/* Avatar options */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-purple-600 hover:bg-purple-500 transition-all shadow-md"
                >
                  <UploadIcon size={14} /> Upload Device Photo
                </button>

                <button
                  type="button"
                  onClick={handleOpenCamera}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 hover:bg-cyan-500/20 transition-all"
                >
                  <CameraIcon size={14} /> Take Photo
                </button>

                <button
                  type="button"
                  onClick={handleRandomAvatar}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-300 bg-white/5 border border-white/10 hover:bg-white/10 transition-all"
                >
                  <ShuffleIcon size={14} /> Robot Avatar
                </button>
              </div>
            </div>

            {/* Name & Username */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5 text-slate-300">
                  Full Name
                </label>
                <input
                  type="text"
                  value={formState.fullName}
                  onChange={(e) => setFormState({ ...formState, fullName: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl text-sm outline-none"
                  style={inputStyle}
                  placeholder="Your full name"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5 text-slate-300">
                  Username
                </label>
                <input
                  type="text"
                  value={formState.username}
                  onChange={(e) => setFormState({ ...formState, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })}
                  className="w-full px-4 py-3 rounded-xl text-sm outline-none"
                  style={inputStyle}
                  placeholder="username"
                />
              </div>
            </div>

            {/* Bio */}
            <div>
              <label className="block text-xs font-medium mb-1.5 text-slate-300">
                Bio
              </label>
              <textarea
                value={formState.bio}
                onChange={(e) => setFormState({ ...formState, bio: e.target.value })}
                className="w-full px-4 py-3 rounded-xl text-sm outline-none resize-none h-24"
                style={inputStyle}
                placeholder="Tell others about yourself..."
                maxLength={300}
              />
            </div>

            {/* Languages & Level */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5 text-slate-300">
                  Native Language
                </label>
                <select
                  value={formState.nativeLanguage}
                  onChange={(e) => setFormState({ ...formState, nativeLanguage: e.target.value })}
                  style={selectStyle}
                >
                  <option value="" style={{ background: "#111320", color: "#fff" }}>Select language</option>
                  {LANGUAGES.map((lang) => (
                    <option key={`native-${lang}`} value={lang.toLowerCase()} style={{ background: "#111320", color: "#fff" }}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5 text-slate-300">
                  Learning Language
                </label>
                <select
                  value={formState.learningLanguage}
                  onChange={(e) => setFormState({ ...formState, learningLanguage: e.target.value })}
                  style={selectStyle}
                >
                  <option value="" style={{ background: "#111320", color: "#fff" }}>Select language</option>
                  {LANGUAGES.map((lang) => (
                    <option key={`learning-${lang}`} value={lang.toLowerCase()} style={{ background: "#111320", color: "#fff" }}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5 text-slate-300">
                  Proficiency (CEFR)
                </label>
                <select
                  value={formState.languageLevel}
                  onChange={(e) => setFormState({ ...formState, languageLevel: e.target.value })}
                  style={selectStyle}
                >
                  {CEFR_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl} style={{ background: "#111320", color: "#fff" }}>
                      {lvl} Level
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Location */}
            <div>
              <label className="block text-xs font-medium mb-1.5 text-slate-300">
                Location
              </label>
              <div className="relative">
                <MapPinIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={formState.location}
                  onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                  className="w-full pl-10 pr-4 py-3 rounded-xl text-sm outline-none"
                  style={inputStyle}
                  placeholder="City, Country"
                />
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isPending}
              className="w-full py-3.5 rounded-xl font-semibold text-sm text-white transition-all duration-200 flex items-center justify-center gap-2"
              style={{
                background: isPending ? "rgba(124,58,237,0.5)" : "linear-gradient(135deg, #7c3aed, #0891b2)",
                boxShadow: isPending ? "none" : "0 4px 20px rgba(124,58,237,0.35)",
              }}
            >
              {isPending ? (
                <>
                  <span className="w-4 h-4 rounded-full animate-spin border-2 border-white border-t-transparent" />
                  Saving Changes...
                </>
              ) : (
                <>
                  <SaveIcon size={16} />
                  Save Changes
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Live Camera Photo Capture Modal */}
      {showCameraModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md p-6 rounded-2xl glass-dark border border-cyan-500/30 text-center space-y-4" style={{ background: "rgba(17,19,32,0.98)" }}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <CameraIcon size={16} className="text-cyan-400" /> Live Camera Photo
              </h3>
              <button onClick={handleCloseCamera} className="text-slate-400 hover:text-white">
                <XIcon size={16} />
              </button>
            </div>

            <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-slate-900 border border-white/10 flex items-center justify-center">
              <video ref={cameraVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={handleCloseCamera}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-slate-300 border border-white/10 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCapturePhoto}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-emerald-600 hover:opacity-90 flex items-center justify-center gap-1.5 shadow-lg"
              >
                <CheckIcon size={14} /> Snap Photo
              </button>
            </div>
          </div>
        </div>
      )}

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
    </div>
  );
};

export default EditProfilePage;
