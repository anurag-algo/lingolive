import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import User from "../../models/User.js";
import AppError from "../../shared/utils/AppError.js";
import logger from "../../shared/utils/logger.js";

const GOOGLE_AUTH_BASE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";

export function getCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    httpOnly: true,
    sameSite: isProduction ? "none" : "lax",
    secure: isProduction,
  };
}

function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET_KEY, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

function getGoogleRedirectUri() {
  return (
    process.env.GOOGLE_REDIRECT_URI ||
    "http://localhost:5001/api/auth/google/callback"
  );
}

function buildGoogleAuthUrl() {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID || "",
    redirect_uri: getGoogleRedirectUri(),
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    prompt: "consent",
  });
  return `${GOOGLE_AUTH_BASE_URL}?${params.toString()}`;
}

// ─── Service Methods ────────────────────────────────────────────────────────

export async function registerUser({ email, password, fullName }) {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError("An account with this email already exists.", 400);
  }

  const idx = Math.floor(Math.random() * 100) + 1;
  const randomAvatar = `https://api.dicebear.com/9.x/bottts/svg?seed=${idx}`;

  const user = await User.create({
    email,
    fullName,
    password,
    profilePic: randomAvatar,
  });

  return user;
}

export async function authenticateUser({ email, password }) {
  // Select password explicitly (field has select:false)
  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    throw new AppError("Invalid email or password.", 401);
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    throw new AppError("Invalid email or password.", 401);
  }

  return user;
}

export async function onboardUser(userId, profileData) {
  const { username } = profileData;

  // Check username uniqueness
  if (username) {
    const taken = await User.findOne({ username, _id: { $ne: userId } });
    if (taken) throw new AppError("This username is already taken.", 400);
  }

  const updated = await User.findByIdAndUpdate(
    userId,
    { ...profileData, isOnboarded: true },
    { new: true, runValidators: true }
  );

  if (!updated) throw new AppError("User not found.", 404);
  return updated;
}

export async function googleAuthCallback(code) {
  const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: getGoogleRedirectUri(),
      grant_type: "authorization_code",
    }),
  });

  const tokenData = await tokenResponse.json();

  if (!tokenResponse.ok || !tokenData.access_token) {
    logger.error("Google token exchange failed", tokenData);
    throw new AppError("Failed to authenticate with Google.", 500);
  }

  const userInfoRes = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  const profile = await userInfoRes.json();

  if (!userInfoRes.ok || !profile.email) {
    throw new AppError("Failed to fetch Google profile.", 500);
  }

  let user = await User.findOne({ email: profile.email });

  if (!user) {
    user = await User.create({
      email: profile.email,
      fullName: profile.name || profile.email,
      password: randomUUID(),
      profilePic: profile.picture || "",
      isGoogleAuth: true,
    });
  } else if (!user.profilePic && profile.picture) {
    user.profilePic = profile.picture;
    await user.save();
  }

  return user;
}

export { signToken, buildGoogleAuthUrl };
