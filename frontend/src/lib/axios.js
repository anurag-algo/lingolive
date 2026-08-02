import axios from "axios";

const getBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (import.meta.env.VITE_BACKEND_URL) {
    const backendUrl = import.meta.env.VITE_BACKEND_URL.replace(/\/$/, "");
    return `${backendUrl}/api`;
  }
  return import.meta.env.MODE === "development" ? "http://localhost:5001/api" : "/api";
};

export const axiosInstance = axios.create({
  baseURL: getBaseUrl(),
  withCredentials: true,
  timeout: 15000,
});

// Response interceptor for global error normalization
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired — the auth query will handle redirect
    }
    return Promise.reject(error);
  }
);
