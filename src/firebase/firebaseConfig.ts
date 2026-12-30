import { getApp, getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
} from "firebase/auth";
// @ts-ignore - Exported at runtime in React Native by @firebase/auth/dist/rn/index.js
import { getReactNativePersistence } from "firebase/auth";
import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const cleanEnv = (val?: string): string => {
  if (!val) return "";
  return val.replace(/^["']|["']$/g, "").trim();
};

const getFirebaseConfig = () => ({
  apiKey: cleanEnv(process.env.EXPO_PUBLIC_FIREBASE_API_KEY),
  authDomain: cleanEnv(process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN),
  projectId: cleanEnv(process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID),
  storageBucket: cleanEnv(process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: cleanEnv(process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
  appId: cleanEnv(process.env.EXPO_PUBLIC_FIREBASE_APP_ID),
});

export const isFirebaseConfigured = (): boolean => {
  const apiKey = cleanEnv(process.env.EXPO_PUBLIC_FIREBASE_API_KEY);
  return Boolean(apiKey && apiKey.length > 0 && !apiKey.includes("DummyApiKey"));
};

// Safe Firebase App instance
export const getSafeFirebaseApp = () => {
  if (!isFirebaseConfigured()) return null;
  return getApps().length === 0 ? initializeApp(getFirebaseConfig()) : getApp();
};

export const app: any = new Proxy({} as any, {
  get(_target, prop) {
    if (prop === "$$typeof" || prop === "__esModule" || prop === "then" || typeof prop === "symbol") {
      return undefined;
    }
    const currentApp = getSafeFirebaseApp();
    if (!currentApp) return undefined;
    const value = (currentApp as any)[prop];
    return typeof value === "function" ? value.bind(currentApp) : value;
  },
  getPrototypeOf() {
    const currentApp = getSafeFirebaseApp();
    return currentApp ? Object.getPrototypeOf(currentApp) : Object.prototype;
  },
});

let _authInstance: any = null;

export const getAuthInstance = () => {
  if (_authInstance) return _authInstance;
  if (!isFirebaseConfigured()) return null;

  const currentApp = getSafeFirebaseApp();
  if (!currentApp) return null;

  try {
    if (
      Platform.OS !== "web" &&
      typeof getReactNativePersistence === "function" &&
      ReactNativeAsyncStorage
    ) {
      // 1. Initialize with React Native AsyncStorage persistence FIRST on native
      _authInstance = initializeAuth(currentApp, {
        persistence: getReactNativePersistence(ReactNativeAsyncStorage),
      });
    } else {
      _authInstance = getAuth(currentApp);
    }
  } catch (initErr: any) {
    // 2. If initializeAuth threw (e.g. auth/already-initialized on hot reload), retrieve existing instance via getAuth
    try {
      _authInstance = getAuth(currentApp);
    } catch {
      console.warn("Firebase Auth instance resolution skipped:", initErr?.message);
      _authInstance = null;
    }
    }

  return _authInstance;
};

export const getFirebaseAuth = () => {
  const instance = getAuthInstance();
  if (!instance) {
    throw new Error("Firebase Auth is not available. Please verify EXPO_PUBLIC_FIREBASE_API_KEY in .env.local.");
  }
  return instance;
};

export const getSafeAuth = () => {
  return getAuthInstance();
};

export const getGoogleProvider = () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
};

let _googleProviderInstance: GoogleAuthProvider | null = null;
export const getSafeGoogleProvider = () => {
  if (!_googleProviderInstance) {
    _googleProviderInstance = getGoogleProvider();
  }
  return _googleProviderInstance;
};

// Proxy forwarding directly to real instance (preserving identity for instanceof checks)
export const googleProvider = new Proxy({} as GoogleAuthProvider, {
  get(_target, prop) {
    if (prop === "$$typeof" || prop === "__esModule" || prop === "then" || typeof prop === "symbol") {
      return undefined;
    }
    const providerInstance = getSafeGoogleProvider();
    const value = (providerInstance as any)[prop];
    return typeof value === "function" ? value.bind(providerInstance) : value;
  },
  getPrototypeOf() {
    return Object.getPrototypeOf(getSafeGoogleProvider());
  },
});

// Safe Proxy for 'auth' so module imports never crash during app boot / route discovery
export const auth: any = new Proxy({} as any, {
  get(_target, prop) {
    if (prop === "$$typeof" || prop === "__esModule" || prop === "then" || typeof prop === "symbol") {
      return undefined;
    }
    const instance = getAuthInstance();
    if (!instance) return undefined;
    const value = instance[prop];
    return typeof value === "function" ? value.bind(instance) : value;
  },
  getPrototypeOf() {
    const instance = getAuthInstance();
    return instance ? Object.getPrototypeOf(instance) : Object.prototype;
  },
});

export default {
  app,
  auth,
  googleProvider,
  isFirebaseConfigured,
  getFirebaseAuth,
  getSafeAuth,
  getSafeGoogleProvider,
};
