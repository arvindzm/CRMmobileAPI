import axios from "axios";

// Which backend to call:
//  1. VITE_API_URL, when it is a real (non-localhost) address: the live site.
//     Set it before "npm run build", e.g. https://your-api.onrender.com/api
//  2. Page opened by LAN IP (phone, another PC): the same host on port 5001.
//  3. Otherwise VITE_API_URL or the local backend.
const isLocalHost = (hostname) => hostname === "localhost" || hostname === "127.0.0.1";

const resolveApiBaseUrl = () => {
  const configured = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");

  if (configured && !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(configured)) {
    return configured;
  }

  if (typeof window !== "undefined" && window.location) {
    const { hostname, protocol } = window.location;
    if (hostname && !isLocalHost(hostname)) {
      return `${protocol}//${hostname}:5001/api`;
    }
  }
  return configured || "http://localhost:5001/api";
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
