import express from "express";
import {
  signup,
  login,
  logout,
  onboard,
  googleAuth,
  googleCallback,
  getMe,
} from "./auth.controller.js";
import { protectRoute } from "../../shared/middleware/auth.middleware.js";
import { authLimiter } from "../../shared/middleware/rateLimit.middleware.js";
import { validate, signupSchema, loginSchema, onboardingSchema } from "./auth.validation.js";

const router = express.Router();

// OAuth
router.get("/google", googleAuth);
router.get("/google/callback", googleCallback);

// Email auth (rate limited)
router.post("/signup", authLimiter, validate(signupSchema), signup);
router.post("/login", authLimiter, validate(loginSchema), login);
router.post("/logout", logout);

// Protected
router.post("/onboarding", protectRoute, validate(onboardingSchema), onboard);
router.get("/me", protectRoute, getMe);

export default router;
