import api from "./api";

export const login = async (credentials: any): Promise<any> => {
  const response = await api.post("/api/users/login", credentials);
  return response.data;
};

export interface CaptchaResponse {
  captchaChallengeId: string;
  captchaId?: string;
  id?: string;
  expression: string;
  num1: number;
  num2: number;
  operator: string;
}

export const getCaptcha = async (): Promise<CaptchaResponse> => {
  const response = await api.get<CaptchaResponse>("/api/users/captcha");
  return response.data;
};

export const verifyTwoFactor = async (data: {
  email: string;
  otp: string;
}): Promise<any> => {
  const response = await api.post("/api/users/verify-2fa", data);
  return response.data;
};

export const resendTwoFactor = async (email: string): Promise<any> => {
  const response = await api.post("/api/users/resend-2fa", null, {
    params: { email },
  });
  return response.data;
};

export const register = async (userData: any): Promise<any> => {
  const response = await api.post("/api/users/register", userData);
  return response.data;
};

export const forgotPassword = async (email: string): Promise<any> => {
  const response = await api.post("/api/users/forgot-password", null, {
    params: { email },
  });
  return response.data;
};

export const verifyResetToken = async (token: string): Promise<any> => {
  const response = await api.post("/api/users/verify-reset-token", { token });
  return response.data;
};

export const resetPassword = async (data: any): Promise<any> => {
  const response = await api.post("/api/users/reset-password", data);
  return response.data;
};

export const verifyEmail = async (token: string): Promise<{ message: string }> => {
  const response = await api.post<{ message: string }>(
    "/api/users/verify-email",
    null,
    { params: { token } },
  );
  return response.data;
};

export const resendVerification = async (
  email: string,
): Promise<{ message: string }> => {
  const response = await api.post<{ message: string }>(
    "/api/users/resend-verification",
    null,
    { params: { email } },
  );
  return response.data;
};

export const logout = async (): Promise<any> => {
  try {
    const response = await api.post("/api/users/logout");
    return response.data;
  } catch (error) {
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

import { PageResponse } from "./AdminService";

export const getAllUsers = async (
  search = "",
  page = 0,
  size = 10,
  role = "",
): Promise<PageResponse<UserResponse>> => {
  const response = await api.get<PageResponse<UserResponse>>("/api/users", {
    params: {
      search: search || undefined,
      role: role || undefined,
      page,
      size,
    },
  });
  return response.data;
};

export const updateUser = async (id: string, userData: any): Promise<any> => {
  const response = await api.put(`/api/users/${id}`, userData);
  return response.data;
};

export const getMyProfile = async (): Promise<UserResponse> => {
  const response = await api.get<UserResponse>("/api/users/profile");
  return response.data;
};

export const updateMyProfile = async (profileData: {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  profilePicture?: string;
}): Promise<UserResponse> => {
  const response = await api.put<UserResponse>(
    "/api/users/profile",
    profileData,
  );
  return response.data;
};

export const deleteMyProfile = async (): Promise<{ message: string }> => {
  const response = await api.delete<{ message: string }>("/api/users/profile");
  return response.data;
};

export const getUserProfile = getMyProfile;

export const toggleTwoFactor = async (enabled: boolean): Promise<any> => {
  const response = await api.put("/api/users/2fa", null, {
    params: { enabled },
  });
  return response.data;
};

export const googleLogin = async (data: {
  idToken: string;
  role?: string;
}): Promise<any> => {
  const response = await api.post("/api/users/google-login", data);
  return response.data;
};
