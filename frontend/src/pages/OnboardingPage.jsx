import { useState } from "react";
import useAuthUser from "../hooks/useAuthUser";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { completeOnboarding } from "../lib/api";
import {
  MapPinIcon,
  ShuffleIcon,
  ZapIcon,
  UserIcon,
  CameraIcon,
  GlobeIcon,
  CheckCircleIcon,
} from "lucide-react";
import { LANGUAGES } from "../constants/index.js";

const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const OnboardingPage = () => {
  const { authUser } = useAuthUser();
  const queryClient = useQueryClient();

  const [formState, setFormState] = useState({
    fullName: authUser?.fullName || "",
    username: authUser?.username || authUser?.email?.split("@")[0] || "",
    bio: authUser?.bio || "",
    nativeLanguage: authUser?.nativeLanguage || "",
    learningLanguage: authUser?.learningLanguage || "",
    languageLevel: authUser?.languageLevel || "A1",
    location: authUser?.location || "",
    profilePic: authUser?.profilePic || "",
  });

  const { mutate: onboardingMutation, isPending } = useMutation({
    mutationFn: completeOnboarding,
    onSuccess: () => {
      toast.success("Profile onboarding complete! Welcome to LingoLive 🎉");
      queryClient.invalidateQueries({ queryKey: ["authUser"] });
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "Onboarding failed");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formState.nativeLanguage || !formState.learningLanguage) {
      toast.error("Please select both native and learning languages");
      return;
    }
    onboardingMutation(formState);
  };

  const handleRandomAvatar = () => {
    const idx = Math.floor(Math.random() * 100) + 1;
    const randomAvatar = `https://api.dicebear.com/9.x/bottts/svg?seed=${idx}`;
    setFormState({ ...formState, profilePic: randomAvatar });
    toast.success("New avatar generated!");
  };

  const inputStyle = {
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.08)",
    color: "#f0f4ff",
  };

  const selectStyle = {
    ...inputStyle,
    borderRadius: "12px",
    padding: "12px 16px",
    fontSize: "14px",
    outline: "none",
    width: "100%",
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6"
      style={{
        background: "#0b0d17",
        backgroundImage:
          "radial-gradient(at 50% 20%, rgba(124,58,237,0.15) 0, transparent 50%), radial-gradient(at 80% 80%, rgba(8,145,178,0.1) 0, transparent 50%)",
      }}
    >
      <div className="w-full max-w-2xl">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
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
            backdropFilter: "blur(20px)",
            boxShadow: "0 8px 32px rgba(0,0,0,0.4), 0 0 40px rgba(124,58,237,0.1)",
          }}
        >
          <h1 className="text-3xl font-bold text-center text-white mb-2" style={{ fontFamily: "'Outfit', sans-serif" }}>
            Setup Your Profile
          </h1>
          <p className="text-sm text-center mb-8" style={{ color: "rgba(240,244,255,0.5)" }}>
            Tell us about your language background so we can find your ideal language partners.
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Avatar Section */}
            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="relative">
                <img
                  src={
                    formState.profilePic ||
                    `https://api.dicebear.com/9.x/bottts/svg?seed=${authUser?._id}`
                  }
                  alt="Avatar Preview"
                  className="w-24 h-24 rounded-2xl object-cover"
                  style={{ border: "2px solid rgba(124,58,237,0.4)" }}
                />
              </div>

              <button
                type="button"
                onClick={handleRandomAvatar}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200"
                style={{
                  background: "rgba(124,58,237,0.15)",
                  border: "1px solid rgba(124,58,237,0.3)",
                  color: "#a78bfa",
                }}
              >
                <ShuffleIcon size={14} />
                Generate New Avatar
              </button>
            </div>

            {/* Full Name & Username */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(240,244,255,0.6)" }}>
                  Full Name
                </label>
                <input
                  type="text"
                  value={formState.fullName}
                  onChange={(e) => setFormState({ ...formState, fullName: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl text-sm outline-none"
                  style={inputStyle}
                  placeholder="Your full name"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(240,244,255,0.6)" }}>
                  Username
                </label>
                <input
                  type="text"
                  value={formState.username}
                  onChange={(e) => setFormState({ ...formState, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })}
                  className="w-full px-4 py-3 rounded-xl text-sm outline-none"
                  style={inputStyle}
                  placeholder="username"
                  required
                />
              </div>
            </div>

            {/* Bio */}
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(240,244,255,0.6)" }}>
                Bio
              </label>
              <textarea
                value={formState.bio}
                onChange={(e) => setFormState({ ...formState, bio: e.target.value })}
                className="w-full px-4 py-3 rounded-xl text-sm outline-none resize-none h-20"
                style={inputStyle}
                placeholder="Share your goals and interests with potential language partners..."
                maxLength={300}
              />
            </div>

            {/* Languages & CEFR */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(240,244,255,0.6)" }}>
                  Native Language
                </label>
                <select
                  value={formState.nativeLanguage}
                  onChange={(e) => setFormState({ ...formState, nativeLanguage: e.target.value })}
                  style={selectStyle}
                  required
                >
                  <option value="">Select language</option>
                  {LANGUAGES.map((lang) => (
                    <option key={`native-${lang}`} value={lang.toLowerCase()}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(240,244,255,0.6)" }}>
                  Learning Language
                </label>
                <select
                  value={formState.learningLanguage}
                  onChange={(e) => setFormState({ ...formState, learningLanguage: e.target.value })}
                  style={selectStyle}
                  required
                >
                  <option value="">Select language</option>
                  {LANGUAGES.map((lang) => (
                    <option key={`learning-${lang}`} value={lang.toLowerCase()}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(240,244,255,0.6)" }}>
                  Proficiency (CEFR)
                </label>
                <select
                  value={formState.languageLevel}
                  onChange={(e) => setFormState({ ...formState, languageLevel: e.target.value })}
                  style={selectStyle}
                >
                  {CEFR_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>{lvl} Level</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Location */}
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(240,244,255,0.6)" }}>
                Location
              </label>
              <div className="relative">
                <MapPinIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "rgba(240,244,255,0.35)" }} />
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

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isPending}
              className="w-full py-3.5 rounded-xl font-semibold text-sm text-white transition-all duration-200 flex items-center justify-center gap-2 mt-4"
              style={{
                background: isPending ? "rgba(124,58,237,0.5)" : "linear-gradient(135deg, #7c3aed, #0891b2)",
                boxShadow: isPending ? "none" : "0 4px 20px rgba(124,58,237,0.35)",
              }}
            >
              {isPending ? (
                <>
                  <span className="w-4 h-4 rounded-full animate-spin border-2 border-white border-t-transparent" />
                  Saving Profile...
                </>
              ) : (
                <>
                  <CheckCircleIcon size={18} />
                  Complete Setup & Start
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default OnboardingPage;
