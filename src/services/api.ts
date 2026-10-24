import axios, { create, type InternalAxiosRequestConfig, type AxiosError } from "axios";
import { router } from "expo-router";
import Toast from "react-native-toast-message";
import { API_BASE_URL } from "../constants/config";
import {
  clearSession,
  getAuthToken,
  getSelectedHospitalId,
  getRefreshToken,
  setAuthToken,
  setRefreshToken,
} from "../storage/AuthStorage";

const api = create({
  baseURL: API_BASE_URL,
  timeout: 10000, // 10s network timeout
  headers: {
    "Content-Type": "application/json",
  },
});

// Flag & queue for silent token refresh
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: any) => void;
  reject: (reason?: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else {
      promise.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const token = await getAuthToken();
    const selectedHospitalId = await getSelectedHospitalId();

    if (config.headers) {
      if (token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      const hasHospitalHeader =
        (typeof (config.headers as any).get === "function" && (config.headers as any).get("X-Hospital-Id")) ||
        (config.headers as any)["X-Hospital-Id"] ||
        (config.headers as any)["x-hospital-id"];

      if (selectedHospitalId && !hasHospitalHeader) {
        if (typeof (config.headers as any).set === "function") {
          (config.headers as any).set("X-Hospital-Id", selectedHospitalId);
        } else {
          config.headers["X-Hospital-Id"] = selectedHospitalId;
        }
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
  async (error: AxiosError<any>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };
    const requestUrl = String(originalRequest?.url || "");

    const isAuthEndpoint =
      requestUrl.includes("/api/users/login") ||
      requestUrl.includes("/api/users/register") ||
      requestUrl.includes("/api/users/forgot-password") ||
      requestUrl.includes("/api/users/reset-password") ||
      requestUrl.includes("/api/users/verify-email") ||
      requestUrl.includes("/api/users/resend-verification") ||
      requestUrl.includes("/api/users/refresh-token");

    // 1. Network Timeout or No Response
    if (error.code === "ECONNABORTED" || error.message?.includes("timeout")) {
      Toast.show({
        type: "error",
        text1: "Connection Timeout",
        text2: "The server took too long to respond. Please check your network.",
      });
      return Promise.reject(error);
    }

    if (!error.response) {
      // Offline or network error
      Toast.show({
        type: "error",
        text1: "Network Error",
        text2: "Unable to connect to the server. Please check your internet connection.",
      });
      return Promise.reject(error);
    }

    const { status, data } = error.response;

    // 2. Handle 401 Unauthorized with Silent Refresh & Request Queue
    if (status === 401 && !isAuthEndpoint && originalRequest) {
      if (originalRequest._retry) {
        await clearSession();
        Toast.show({
          type: "error",
          text1: "Session Expired",
          text2: "Please sign in again to continue.",
        });
        setTimeout(() => router.replace("/select-portal"), 100);
        return Promise.reject(error);
      }

      const refreshToken = await getRefreshToken();

      // If we have a refresh token, attempt silent refresh
      if (refreshToken) {
        if (isRefreshing) {
          // If a refresh is already in-flight, enqueue this request
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          })
            .then((newToken) => {
              if (originalRequest.headers && newToken) {
                originalRequest.headers.Authorization = `Bearer ${newToken}`;
              }
              return api(originalRequest);
            })
            .catch((err) => Promise.reject(err));
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
          // Attempt refresh call directly with raw axios to avoid interceptor loop
          const refreshResponse = await axios.post(
            `${API_BASE_URL}/api/users/refresh-token`,
            { refreshToken },
            { timeout: 8000 }
          );

          const newAccessToken =
            refreshResponse.data?.accessToken ||
            refreshResponse.data?.token;
          const newRefreshToken =
            refreshResponse.data?.refreshToken || refreshToken;

          if (newAccessToken) {
            await setAuthToken(newAccessToken);
            await setRefreshToken(newRefreshToken);
            processQueue(null, newAccessToken);

            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            }
            return api(originalRequest);
          } else {
            throw new Error("No access token returned from refresh");
          }
        } catch (refreshErr) {
          processQueue(refreshErr, null);
          await clearSession();
          Toast.show({
            type: "error",
            text1: "Session Expired",
            text2: "Your session has expired. Please sign in again.",
          });
          setTimeout(() => router.replace("/select-portal"), 100);
          return Promise.reject(refreshErr);
        } finally {
          isRefreshing = false;
        }
      } else {
        // No refresh token available, clear session safely
        const hasStoredToken = Boolean(await getAuthToken());
        if (hasStoredToken) {
          await clearSession();
          Toast.show({
            type: "error",
            text1: "Session Expired",
            text2: "Please log in again.",
          });
          setTimeout(() => router.replace("/select-portal"), 100);
        }
      }
    }

    // 3. Handle 500 Internal Server Errors with User-Friendly Toast
    if (status >= 500) {
      Toast.show({
        type: "error",
        text1: "Server Error",
        text2: data?.message || "An unexpected server error occurred. Please try again shortly.",
      });
    }

    return Promise.reject(error);
  }
);

export default api;
