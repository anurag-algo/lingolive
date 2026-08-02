import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      maxlength: [60, "Full name cannot exceed 60 characters"],
    },
    username: {
      type: String,
      unique: true,
      sparse: true, // allow null/undefined (populated on onboarding)
      trim: true,
      lowercase: true,
      minlength: [3, "Username must be at least 3 characters"],
      maxlength: [30, "Username cannot exceed 30 characters"],
      match: [/^[a-z0-9_]+$/, "Username can only contain letters, numbers, and underscores"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters"],
      select: false, // Never return password by default
    },
    profilePic: {
      type: String,
      default: "",
    },
    profilePicPublicId: {
      // For Cloudinary deletion
      type: String,
      default: "",
    },
    bio: {
      type: String,
      default: "",
      maxlength: [300, "Bio cannot exceed 300 characters"],
    },
    // Language profile
    nativeLanguage: {
      type: String,
      default: "",
    },
    learningLanguage: {
      type: String,
      default: "",
    },
    // Additional learning languages (future multi-language support)
    learningLanguages: [
      {
        language: { type: String },
        level: { type: String, enum: CEFR_LEVELS, default: "A1" },
      },
    ],
    languageLevel: {
      type: String,
      enum: CEFR_LEVELS,
      default: "A1",
    },
    // Personal info
    location: {
      type: String,
      default: "",
    },
    interests: [
      {
        type: String,
        maxlength: 30,
      },
    ],
    // Onboarding state
    isOnboarded: {
      type: Boolean,
      default: false,
    },
    // Social graph
    friends: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    // Presence
    isOnline: {
      type: Boolean,
      default: false,
    },
    lastSeen: {
      type: Date,
      default: Date.now,
    },
    // Gamification scaffolding
    xp: {
      type: Number,
      default: 0,
      min: 0,
    },
    streak: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastActiveDate: {
      type: Date,
    },
    // Account metadata
    isGoogleAuth: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// --- Indexes for performance ---
userSchema.index({ nativeLanguage: 1, learningLanguage: 1 });
userSchema.index({ isOnboarded: 1 });
userSchema.index({ xp: -1 }); // Leaderboard queries
// Note: username already has a unique index from the schema definition

// --- Password hashing ---
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// --- Instance methods ---
userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

userSchema.methods.isBlockedBy = function (userId) {
  if (!this.blockedUsers || !Array.isArray(this.blockedUsers)) return false;
  return this.blockedUsers.some((id) => id && id.toString() === userId.toString());
};

userSchema.methods.isFriendWith = function (userId) {
  if (!this.friends || !Array.isArray(this.friends)) return false;
  return this.friends.some((id) => id && id.toString() === userId.toString());
};

const User = mongoose.model("User", userSchema);
export default User;
