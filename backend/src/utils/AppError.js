/**
 * AppError — Operational errors that we expect and handle gracefully.
 * Distinguishes between operational errors (safe to expose) and
 * programming errors (should never reach the client).
 */
export class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith("4") ? "fail" : "error";
    this.isOperational = true;

    // Capture stack trace, excluding constructor call from it
    Error.captureStackTrace(this, this.constructor);
  }
}

export default AppError;
