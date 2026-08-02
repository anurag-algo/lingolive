import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5001";

/**
 * Single Socket.IO client instance for the entire frontend application.
 * autoConnect is false to prevent premature connections before authentication.
 * transports: ["polling", "websocket"] enables HTTP long-polling handshake
 * with seamless WebSocket upgrade, preventing "WebSocket closed before connection established" errors.
 */
export const socket = io(SOCKET_URL, {
  autoConnect: false,
  withCredentials: true,
  transports: ["polling", "websocket"],
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 10000,
});

export default socket;
