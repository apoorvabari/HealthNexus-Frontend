import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const TOKEN_KEY = "@healthnexus_token";
const REFRESH_TOKEN_KEY = "@healthnexus_refresh_token";
const USER_KEY = "@healthnexus_user";
const SELECTED_HOSPITAL_KEY = "@healthnexus_selected_hospital";

export interface UserSession {
  id?: string;
  userId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: string;
  token?: string;
  refreshToken?: string;
  [key: string]: any;
}

const setItem = async (key: string, value: string) => {
  if (Platform.OS === "web") {
    try {
      sessionStorage.setItem(key, value);
    } catch (e) {
      console.warn("sessionStorage not available, fallback to AsyncStorage", e);
      await AsyncStorage.setItem(key, value);
    }
  } else {
    await AsyncStorage.setItem(key, value);
  }
};

const getItem = async (key: string): Promise<string | null> => {
  if (Platform.OS === "web") {
    try {
      return sessionStorage.getItem(key);
    } catch (e) {
      console.warn("sessionStorage not available, fallback to AsyncStorage", e);
      return await AsyncStorage.getItem(key);
    }
  } else {
    return await AsyncStorage.getItem(key);
  }
};

const removeItem = async (key: string) => {
  if (Platform.OS === "web") {
    try {
      sessionStorage.removeItem(key);
    } catch (e) {
      console.warn("sessionStorage not available, fallback to AsyncStorage", e);
      await AsyncStorage.removeItem(key);
    }
  } else {
    await AsyncStorage.removeItem(key);
  }
};

export const saveSession = async (token: string, user: any): Promise<void> => {
  try {
    await setItem(TOKEN_KEY, token);
    await setItem(USER_KEY, JSON.stringify(user));
  } catch (error) {
    console.error("Error saving auth session:", error);
  }
};

export const saveUserProfilePic = async (userId: string, imageUri: string): Promise<void> => {
  try {
    await setItem(`@healthnexus_pic_${userId}`, imageUri);
  } catch (error) {
    console.error("Error saving profile picture:", error);
  }
};

export const getUserProfilePic = async (userId: string): Promise<string | null> => {
  try {
    return await getItem(`@healthnexus_pic_${userId}`);
  } catch (error) {
    return null;
  }
};

export const getUserSession = async (): Promise<UserSession | null> => {
  try {
    const token = await getItem(TOKEN_KEY);
    const userJson = await getItem(USER_KEY);
    if (!userJson) return null;
    const user = JSON.parse(userJson);
    return { ...user, token };
  } catch (error) {
    console.error("Error getting user session:", error);
    return null;
  }
};

export const getAuthToken = async (): Promise<string | null> => {
  try {
    return await getItem(TOKEN_KEY);
  } catch (error) {
    console.error("Error getting auth token:", error);
    return null;
  }
};

export const setSelectedHospitalId = async (hospitalId: string | null | undefined): Promise<void> => {
  const normalized = hospitalId?.trim();
  if (normalized) {
    await setItem(SELECTED_HOSPITAL_KEY, normalized);
  } else {
    await removeItem(SELECTED_HOSPITAL_KEY);
  }
};

export const getSelectedHospitalId = async (): Promise<string | null> => {
  try {
    return await getItem(SELECTED_HOSPITAL_KEY);
  } catch (error) {
    console.error("Error getting selected hospital:", error);
    return null;
  }
};

export const clearSelectedHospitalId = async (): Promise<void> => {
  try {
    await removeItem(SELECTED_HOSPITAL_KEY);
  } catch (error) {
    console.error("Error clearing selected hospital:", error);
  }
};

export const getRefreshToken = async (): Promise<string | null> => {
  try {
    return await getItem(REFRESH_TOKEN_KEY);
  } catch (error) {
    console.error("Error getting refresh token:", error);
    return null;
  }
};

export const setRefreshToken = async (refreshToken: string | null): Promise<void> => {
  try {
    if (refreshToken) {
      await setItem(REFRESH_TOKEN_KEY, refreshToken);
    } else {
      await removeItem(REFRESH_TOKEN_KEY);
    }
  } catch (error) {
    console.error("Error setting refresh token:", error);
  }
};

export const setAuthToken = async (token: string): Promise<void> => {
  try {
    await setItem(TOKEN_KEY, token);
  } catch (error) {
    console.error("Error setting auth token:", error);
  }
};

export const clearSession = async (): Promise<void> => {
  try {
    await removeItem(TOKEN_KEY);
    await removeItem(REFRESH_TOKEN_KEY);
    await removeItem(USER_KEY);
    await removeItem(SELECTED_HOSPITAL_KEY);
  } catch (error) {
    console.error("Error clearing auth session:", error);
  }
};

export const setUserSession = async (userSession: UserSession): Promise<void> => {
  try {
    const { token, ...userData } = userSession;
    if (token) {
      await setItem(TOKEN_KEY, token);
    }
    await setItem(USER_KEY, JSON.stringify(userData));
  } catch (error) {
    console.error("Error setting user session:", error);
  }
};

export const saveUserSession = saveSession;
export const clearUserSession = clearSession;
export const clearAuth = clearSession;
export const getSession = getUserSession;

export const AuthStorage = {
  saveSession,
  saveUserSession,
  clearSession,
  clearUserSession,
  clearAuth,
  getUserSession,
  getSession,
  getAuthToken,
  getToken: getAuthToken,
  setAuthToken,
  setToken: setAuthToken,
  getUser: getUserSession,
  setUser: setUserSession,
  setSelectedHospitalId,
  getSelectedHospitalId,
  clearSelectedHospitalId,
  setActiveHospitalId: setSelectedHospitalId,
  getActiveHospitalId: getSelectedHospitalId,
  clearActiveHospitalId: clearSelectedHospitalId,
  clear: clearSession,
};

export default AuthStorage;


