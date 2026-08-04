import {
  registerUser,
  authenticateUser,
  onboardUser,
  googleAuthCallback,
  buildGoogleAuthUrl,
  getCookieOptions,
  signToken,
} from "./auth.service.js";
import { sendSuccess, sendCreated } from "../../utils/response.js";
import AppError from "../../utils/AppError.js";

export async function signup(req, res, next) {
  try {
    const user = await registerUser(req.body);
    const token = signToken(user._id);
    res.cookie("jwt", token, getCookieOptions());
    sendCreated(res, { user });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const user = await authenticateUser(req.body);
    const token = signToken(user._id);
    res.cookie("jwt", token, getCookieOptions());
    sendSuccess(res, { user });
  } catch (error) {
    next(error);
  }
}

export function logout(req, res) {
  res.clearCookie("jwt", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
  });
  sendSuccess(res, { message: "Logged out successfully" });
}

export async function onboard(req, res, next) {
  try {
    const user = await onboardUser(req.user._id, req.body);
    sendSuccess(res, { user });
  } catch (error) {
    next(error);
  }
}

export function googleAuth(req, res, next) {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return next(
      new AppError("Google OAuth is not configured on this server.", 500)
    );
  }
  res.redirect(buildGoogleAuthUrl());
}

export async function googleCallback(req, res, next) {
  try {
    const { code } = req.query;
    if (!code) {
      return res.redirect(
        `${process.env.CLIENT_ORIGIN}?error=missing_code`
      );
    }

    const user = await googleAuthCallback(code);
    const token = signToken(user._id);
    res.cookie("jwt", token, getCookieOptions());
    res.redirect(process.env.CLIENT_ORIGIN || "http://localhost:5173");
  } catch (error) {
    next(error);
  }
}

export function getMe(req, res) {
  sendSuccess(res, { user: req.user });
}
