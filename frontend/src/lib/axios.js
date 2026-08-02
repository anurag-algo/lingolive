import axios from "axios";

export const axiosInstance = axios.create({
  baseURL: `${import.meta.env.VITE_BACKEND_URL || "http://localhost:5001"}/api`,
  withCredentials: true,
  timeout: 10000,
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
