import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const TOKEN_KEY = "@healthnexus_token";
const USER_KEY = "@healthnexus_user";

export interface UserSession {
  id?: string;
  userId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: string;
  token?: string;
  activeHospitalId?: string;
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

export const clearSession = async (): Promise<void> => {
  try {
    await removeItem(TOKEN_KEY);
    await removeItem(USER_KEY);
  } catch (error) {
    console.error("Error clearing auth session:", error);
  }
};

export const updateSessionHospital = async (
  hospitalId?: string,
): Promise<void> => {
  try {
    const userJson = await getItem(USER_KEY);
    if (!userJson) return;
    const user = JSON.parse(userJson);
    const updated = { ...user, activeHospitalId: hospitalId };
    await setItem(USER_KEY, JSON.stringify(updated));
  } catch (error) {
    console.error("Error updating active hospital in session:", error);
  }
};

export const getSelectedHospitalId = async (): Promise<string | null> => {
  try {
    const userJson = await getItem(USER_KEY);
    if (!userJson) return null;
    const user = JSON.parse(userJson);
    return user?.activeHospitalId || user?.hospitalId || null;
  } catch (error) {
    console.error("Error getting selected hospital id:", error);
    return null;
  }
};

export const saveUserSession = saveSession;
export const clearUserSession = clearSession;
export const getSession = getUserSession;
export const clearAuth = clearSession;
export const setSelectedHospitalId = updateSessionHospital;

export const setUserSession = async (user: any): Promise<void> => {
  try {
    const token = (await getItem(TOKEN_KEY)) || user?.token || "";
    await setItem(TOKEN_KEY, token);
    await setItem(USER_KEY, JSON.stringify(user));
  } catch (error) {
    console.error("Error setting user session:", error);
  }
};

export const setRefreshToken = async (refreshToken: string): Promise<void> => {
  try {
    await setItem("@healthnexus_refresh_token", refreshToken);
  } catch (error) {
    console.error("Error saving refresh token:", error);
  }
};

export const getUserProfilePic = async (userId: string): Promise<string | null> => {
  return getItem(`@healthnexus_avatar_${userId}`);
};

export const saveUserProfilePic = async (userId: string, base64: string): Promise<void> => {
  await setItem(`@healthnexus_avatar_${userId}`, base64);
};
