import Constants from "expo-constants";
import { Platform } from "react-native";

const normalizeUrl = (value: string): string => value.trim().replace(/\/$/, "");

const getExpoHost = (): string | null => {
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return null;

  const host = hostUri.split(":")[0]?.trim();
  return host || null;
};

const explicitApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
const explicitWsUrl = process.env.EXPO_PUBLIC_WS_URL?.trim();

const developmentHost = getExpoHost();

const defaultApiUrl =
  Platform.OS === "web"
    ? "http://localhost:8080"
    : developmentHost
      ? `http://${developmentHost}:8080`
      : "http://localhost:8080";

const defaultWsUrl =
  Platform.OS === "web"
    ? "ws://localhost:8080/ws-healthnexus"
    : developmentHost
      ? `ws://${developmentHost}:8080/ws-healthnexus`
      : "ws://localhost:8080/ws-healthnexus";

export const API_BASE_URL = normalizeUrl(explicitApiUrl || defaultApiUrl);
export const WS_BASE_URL = normalizeUrl(explicitWsUrl || defaultWsUrl);
