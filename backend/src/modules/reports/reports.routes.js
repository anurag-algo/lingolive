import express from "express";
import { protectRoute } from "../../shared/middleware/auth.middleware.js";
import { apiLimiter } from "../../shared/middleware/rateLimit.middleware.js";
import { sendCreated, sendSuccess } from "../../shared/utils/response.js";
import { createReport, getMyReports } from "./reports.service.js";

const router = express.Router();

router.use(protectRoute);
router.use(apiLimiter);

router.post("/", async (req, res, next) => {
  try {
    const report = await createReport(req.user._id, req.body);
    sendCreated(res, { report, message: "Report submitted successfully. Thank you for keeping LingoLive safe." });
  } catch (err) {
    next(err);
  }
});

router.get("/my-reports", async (req, res, next) => {
  try {
    const reports = await getMyReports(req.user._id);
    sendSuccess(res, { reports });
  } catch (err) {
    next(err);
  }
});

export default router;
