import Report from "../../models/Report.js";
import AppError from "../../shared/utils/AppError.js";
import logger from "../../shared/utils/logger.js";

export async function createReport(reporterId, reportData) {
  const { reportedUserId, reason, description, sessionId } = reportData;

  if (reporterId.toString() === reportedUserId.toString()) {
    throw new AppError("You cannot report yourself.", 400);
  }

  const existing = await Report.findOne({
    reporter: reporterId,
    reported: reportedUserId,
    status: "pending",
  });

  if (existing) {
    throw new AppError("You have already submitted a pending report for this user.", 400);
  }

  const report = await Report.create({
    reporter: reporterId,
    reported: reportedUserId,
    reason,
    description,
    sessionId: sessionId || null,
  });

  logger.info(`User report created: ${reporterId} reported ${reportedUserId} for ${reason}`);
  return report;
}

export async function getMyReports(userId) {
  return Report.find({ reporter: userId }).sort({ createdAt: -1 });
}
