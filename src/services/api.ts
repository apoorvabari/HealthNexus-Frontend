import { create, type InternalAxiosRequestConfig } from "axios";
import { router } from "expo-router";
import { API_BASE_URL } from "../constants/config";
import {
  clearSession,
  getAuthToken,
  getSelectedHospitalId,
} from "../storage/AuthStorage";

const api = create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const token = await getAuthToken();
    const selectedHospitalId = await getSelectedHospitalId();

    if (config.headers) {
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      if (selectedHospitalId) {
        config.headers["X-Hospital-Id"] = selectedHospitalId;
      }
    }
    return config;
  },
  (error: any) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    if (error.response?.status === 401) {
      const requestUrl = String(error.config?.url || "");
      const hasStoredToken = Boolean(await getAuthToken());
      const isAuthEndpoint =
        requestUrl.includes("/api/users/login") ||
        requestUrl.includes("/api/users/register") ||
        requestUrl.includes("/api/users/forgot-password") ||
        requestUrl.includes("/api/users/reset-password") ||
        requestUrl.includes("/api/users/verify-email") ||
        requestUrl.includes("/api/users/resend-verification");

      if (hasStoredToken && !isAuthEndpoint) {
        await clearSession();
        setTimeout(() => router.replace("/select-portal"), 0);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
