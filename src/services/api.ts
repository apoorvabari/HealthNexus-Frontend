import axios, { InternalAxiosRequestConfig } from "axios";
import {
  getAuthToken,
  clearSession,
  getUserSession,
  updateSessionHospital,
} from "../storage/AuthStorage";
import { router } from "expo-router";

const getDefaultApiBaseUrl = () => {
  if (
    typeof window !== "undefined" &&
    window.location?.hostname &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  ) {
    return `${window.location.protocol}//${window.location.hostname}:8080`;
  }
  return "http://localhost:8080";
};

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL?.trim() || getDefaultApiBaseUrl()
).replace(/\/+$/, "");

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const token = await getAuthToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const session = await getUserSession();
    if (session?.activeHospitalId && config.headers) {
      config.headers["X-Hospital-Id"] = session.activeHospitalId;
    }
    return config;
  },
  (error: any) => {
    return Promise.reject(error);
  },
);

api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    if (error.response && error.response.status === 401) {
      const url = String(error.config?.url || "");
      const isPublicAuthAttempt =
        url.includes("/api/users/login") ||
        url.includes("/api/users/verify-2fa");
      if (!isPublicAuthAttempt) {
        const session = await getUserSession();
        const roleStr = session?.role?.toLowerCase();
        await clearSession();
        if (router && typeof router.replace === "function") {
          setTimeout(() => {
            if (roleStr) {
              router.replace(`/login?role=${encodeURIComponent(roleStr)}`);
            }
          }, 0);
        }
      }
    } else if (
      error.response &&
      error.response.status === 403 &&
      error.config?.headers?.["X-Hospital-Id"]
    ) {
      const msg = String(error.response?.data?.message || "").toLowerCase();
      if (msg.includes("selected hospital") || msg.includes("do not have access")) {
        await updateSessionHospital(undefined);
      }
    }
    return Promise.reject(error);
  },
);

export function getApiErrorMessage(
  error: any,
  fallback = "Something went wrong. Please try again.",
): string {
  if (!error?.response) {
    return error?.message || "Cannot connect to server. Please check your network.";
  }
  const data = error.response.data;
  if (data?.errors && typeof data.errors === "object") {
    const joined = Object.values(data.errors).filter(Boolean).join(" ");
    if (joined) return joined;
  }
  const raw = data?.message || data?.error || error.message || fallback;
  return String(raw);
}

export default api;
