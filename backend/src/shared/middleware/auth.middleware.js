import jwt from "jsonwebtoken";
import User from "../../models/User.js";
import AppError from "../utils/AppError.js";

/**
 * HTTP route protection middleware.
 * Reads JWT from httpOnly cookie and attaches user to req.
 */

export const protectRoute = async (req, res, next) => {
  try {
    console.log("========== AUTH DEBUG ==========");
    console.log("Cookie Header:", req.headers.cookie);
    console.log("Parsed Cookies:", req.cookies);

    const token = req.cookies.jwt;

    console.log("JWT Token:", token);
    console.log("JWT_SECRET exists:", !!process.env.JWT_SECRET_KEY);

    if (!token) {
      console.log("❌ No token");
      return next(new AppError("Unauthorized — please log in to continue.", 401));
    }

    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
      console.log("✅ Decoded:", decoded);
    } catch (err) {
      console.log("❌ JWT VERIFY FAILED");
      console.log(err.name);
      console.log(err.message);
      return next(err);
    }

    const user = await User.findById(decoded.userId).select("-password");

    console.log("User:", user?._id);

    if (!user) {
      console.log("❌ User not found");
      return next(
        new AppError("The user belonging to this token no longer exists.", 401)
      );
    }

    console.log("✅ Authentication successful");

    req.user = user;
    next();
  } catch (err) {
    console.log("Unexpected auth error:", err);
    next(err);
  }
};


// export const protectRoute = async (req, res, next) => {
//   try {
//     const token = req.cookies.jwt;

//     if (!token) {
//       return next(new AppError("Unauthorized — please log in to continue.", 401));
//     }

//     const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
//     const user = await User.findById(decoded.userId).select("-password");

//     if (!user) {
//       return next(new AppError("The user belonging to this token no longer exists.", 401));
//     }

//     req.user = user;
//     next();
//   } catch (error) {
//     next(error); // JWT errors handled by globalErrorHandler
//   }
// };

/**
 * Socket.IO authentication middleware.
 * Verifies JWT sent as auth.token during handshake.
 */
export const socketAuth = async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.cookie
      ?.split(";")
      .find((c) => c.trim().startsWith("jwt="))
      ?.split("=")[1];

    if (!token) {
      return next(new Error("Authentication required"));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
    const user = await User.findById(decoded.userId).select("-password");

    if (!user) {
      return next(new Error("User not found"));
    }

    socket.user = user;
    socket.userId = user._id.toString();
    next();
  } catch (error) {
    next(new Error("Invalid authentication token"));
  }
};
