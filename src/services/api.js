import axios from "axios";

// Dynamically resolve API URL so that localhost, 127.0.0.1, LAN IP (192.168.x.x),
// and cross-device testing all route to the actual host without "Network Error"
const resolveApiBaseUrl = () => {
  if (typeof window !== "undefined" && window.location) {
    const { hostname, protocol } = window.location;
    // When accessing via network IP or domain (from phone, another PC, etc.)
    if (hostname && hostname !== "localhost" && hostname !== "127.0.0.1") {
      return `${protocol}//${hostname}:5000/api`;
    }
  }
  return import.meta.env.VITE_API_URL || "http://localhost:5000/api";
};

export const API_BASE_URL = resolveApiBaseUrl();

export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

// Attach JWT automatically to protected API requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
