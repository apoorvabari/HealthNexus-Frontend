import api from "./api";
import type { PageResponse } from "./AdminService";

export const login = async (credentials: any): Promise<any> => {
  const response = await api.post("/api/users/login", credentials);
  return response.data;
};

export const register = async (userData: any): Promise<any> => {
  const response = await api.post("/api/users/register", userData);
  return response.data;
};

export interface CaptchaResponse {
  captchaChallengeId?: string;
  captchaId?: string;
  id?: string;
  expression?: string;
  question?: string;
  num1?: number;
  num2?: number;
  operator?: string;
  [key: string]: any;
}

export const getCaptcha = async (): Promise<CaptchaResponse> => {
  const response = await api.get<CaptchaResponse>("/api/users/captcha");
  return response.data;
};

export const resetPassword = async (data: any): Promise<any> => {
  const response = await api.post("/api/users/reset-password", data);
  return response.data;
};

export const requestPasswordReset = async (email: string): Promise<any> => {
  const response = await api.post("/api/users/forgot-password", null, {
    params: { email },
  });
  return response.data;
};

export const verifyEmail = async (token: string): Promise<any> => {
  const response = await api.post("/api/users/verify-email", null, { params: { token } });
  return response.data;
};

export const resendVerification = async (email: string): Promise<any> => {
  const response = await api.post("/api/users/resend-verification", null, {
    params: { email: email.trim() },
  });
  return response.data;
};

export const logout = async (userId?: string): Promise<any> => {
  try {
    const response = await api.post("/api/users/logout", null, {
      params: { userId },
    });
    return response.data;
  } catch {
    return { success: true };
  }
};

export interface UserResponse {
  id: string;
  userId?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  role?: string;
  isActive?: boolean;
  isDeleted?: boolean;
  lastLogin?: string;
  [key: string]: any;
}

export const getAllUsers = async (
  search = "",
  page = 0,
  size = 10,
  role?: string,
): Promise<PageResponse<UserResponse>> => {
  const params = new URLSearchParams({
    search,
    page: String(page),
    size: String(size),
  });

  if (role && role !== "ALL") {
    params.set("role", role);
  }

  const response = await api.get<PageResponse<UserResponse>>(
    `/api/users?${params.toString()}`,
  );

  return response.data;
};
