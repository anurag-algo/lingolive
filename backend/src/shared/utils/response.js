/**
 * Standardized API response helpers.
 * Keeps all controller responses consistent in shape.
 */

export const sendSuccess = (res, data = {}, statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    ...data,
  });
};

export const sendError = (res, message, statusCode = 500, details = null) => {
  const body = { success: false, message };
  if (details && process.env.NODE_ENV !== "production") {
    body.details = details;
  }
  return res.status(statusCode).json(body);
};

export const sendCreated = (res, data = {}) => sendSuccess(res, data, 201);

export const sendNoContent = (res) => res.status(204).send();
