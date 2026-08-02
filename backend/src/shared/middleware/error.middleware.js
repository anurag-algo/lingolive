import logger from "../utils/logger.js";
import AppError from "../utils/AppError.js";

/**
 * Handle Mongoose CastError (invalid ObjectId, etc.)
 */
function handleCastError(err) {
  return new AppError(`Invalid ${err.path}: ${err.value}`, 400);
}

/**
 * Handle Mongoose duplicate key error
 */
function handleDuplicateKeyError(err) {
  const field = err.keyValue ? Object.keys(err.keyValue)[0] : "Field";
  const value = err.keyValue ? err.keyValue[field] : "";
  return new AppError(
    `${field} "${value}" is already taken or duplicate.`,
    400
  );
}

/**
 * Handle Mongoose validation errors
 */
function handleValidationError(err) {
  const messages = err.errors ? Object.values(err.errors).map((e) => e.message) : [err.message];
  return new AppError(`Validation failed: ${messages.join(". ")}`, 400);
}

/**
 * Handle JWT errors
 */
function handleJWTError() {
  return new AppError("Invalid token. Please log in again.", 401);
}

function handleJWTExpiredError() {
  return new AppError("Your token has expired. Please log in again.", 401);
}

/**
 * Global Express error handler.
 * Must be registered LAST in the middleware chain.
 */
export const globalErrorHandler = (err, req, res, next) => {
  let error = err;

  // Transform known Mongoose/JWT error types into AppErrors BEFORE reading statusCode
  if (err.name === "CastError") error = handleCastError(err);
  if (err.code === 11000) error = handleDuplicateKeyError(err);
  if (err.name === "ValidationError") error = handleValidationError(err);
  if (err.name === "JsonWebTokenError") error = handleJWTError();
  if (err.name === "TokenExpiredError") error = handleJWTExpiredError();

  const statusCode = error.statusCode || 500;
  const message = error.message || "Something went wrong. Please try again later.";

  // Log all server errors (500+)
  if (statusCode >= 500) {
    logger.error(`${req.method} ${req.path} — ${message}`, {
      stack: error.stack,
      body: req.body,
    });
  }

  const isDev = process.env.NODE_ENV === "development";

  if (error.isOperational) {
    return res.status(statusCode).json({
      success: false,
      message,
      ...(isDev && { stack: error.stack }),
    });
  }

  return res.status(statusCode).json({
    success: false,
    message,
    ...(isDev && { stack: error.stack, originalMessage: error.message }),
  });
};
