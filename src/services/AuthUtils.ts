import { Platform } from "react-native";
import Toast from "react-native-toast-message";

import { googleLogin as apiGoogleLogin } from "./UserService";
import { saveSession } from "../storage/AuthStorage";
import { getMyPatientProfile } from "./PatientService";

export interface PostLoginOptions {
  response: any;
  currentRoleKey: string;
  router: any;
  setErrorModalConfig?: (config: any) => void;
  setErrorModalVisible?: (visible: boolean) => void;
  onSuccess?: () => void;
}

export const processPostLogin = async ({
  response,
  currentRoleKey,
  router,
  setErrorModalConfig,
  setErrorModalVisible,
  onSuccess,
}: PostLoginOptions): Promise<boolean> => {
  const responseRole = (response.role || "").toUpperCase().replace("ROLE_", "");
  const normalizedCurrentRole = currentRoleKey ? currentRoleKey.trim().toUpperCase() : "";

  if (normalizedCurrentRole && responseRole !== normalizedCurrentRole) {
    const portalNames: Record<string, string> = {
      PATIENT: "Patient Portal",
      DOCTOR: "Doctor Console",
      RECEPTIONIST: "Receptionist Desk",
      ADMIN: "Admin Portal",
    };
    const actualPortal = portalNames[responseRole] || `${responseRole.toLowerCase()} portal`;
    const currentPortal = portalNames[normalizedCurrentRole] || `${normalizedCurrentRole.toLowerCase()} portal`;

    if (setErrorModalConfig && setErrorModalVisible) {
      setErrorModalConfig({
        title: "Wrong Portal Access",
        message: `This account is registered as a ${responseRole} and cannot log into the ${currentPortal}. Please switch to the ${actualPortal}.`,
        type: "ROLE_MISMATCH",
        suggestedRole: responseRole.toLowerCase(),
      });
      setErrorModalVisible(true);
    }

    Toast.show({
      type: "error",
      text1: "Invalid Portal",
      text2: `You belong to the ${responseRole.toLowerCase()} portal.`,
    });
    return false;
  }

  if (response.accessToken) {
    await saveSession(response.accessToken, {
      id: response.id?.toString(),
      userId: response.userId?.toString(),
      firstName: response.firstName,
      lastName: response.lastName,
      email: response.email,
      role: responseRole,
      lastLogin: response.lastLogin,
    });
    if (response.refreshToken) {
      const { setRefreshToken } = await import("../storage/AuthStorage");
      await setRefreshToken(response.refreshToken);
    }
    const assignedHospitalId = response.hospitalId || response.hospital?.id;
    if (assignedHospitalId) {
      const { setSelectedHospitalId } = await import("../storage/AuthStorage");
      await setSelectedHospitalId(String(assignedHospitalId));
    }
  }

  Toast.show({
    type: "success",
    text1: "Login Successful",
    text2: response.message || "Welcome to your workspace!",
  });

  if (onSuccess) {
    onSuccess();
  }

  setTimeout(async () => {
    if (responseRole === "PATIENT") {
      try {
        const patientProfile = await getMyPatientProfile();
        const isIncomplete =
          !patientProfile.phoneNumber ||
          !patientProfile.bloodGroup ||
          !patientProfile.dateOfBirth ||
          !patientProfile.postalCode;
        if (isIncomplete) {
          router.replace("/patient/profile");
          return;
        }
      } catch {
        // If profile fetch fails, route to patient home
      }
      router.replace("/patient/home");
    } else if (responseRole === "DOCTOR") {
      router.replace("/doctor/home");
    } else if (responseRole === "RECEPTIONIST") {
      router.replace("/receptionist/home");
    } else if (responseRole === "ADMIN") {
      router.replace("/admin/home");
    } else {
      router.replace("/select-portal");
    }
  }, 800);

  return true;
};

export const signInWithGoogle = async (role: string): Promise<any> => {
  let idToken: string | undefined;

  if (Platform.OS === "web") {
    const { isFirebaseConfigured, getSafeAuth, getSafeGoogleProvider } = await import("../firebase/firebaseConfig");
    const { signInWithPopup } = await import("firebase/auth");

    if (!isFirebaseConfigured()) {
      Toast.show({
        type: "error",
        text1: "Google Sign-In Unavailable",
        text2: "Firebase credentials are missing in .env.local.",
      });
      throw new Error("Firebase credentials are not configured in .env.local.");
    }

    const authInstance = getSafeAuth();
    const providerInstance = getSafeGoogleProvider();
    const result = await signInWithPopup(authInstance, providerInstance);
    idToken = await result.user.getIdToken();
  } else {
    try {
      const GoogleSigninModule = require("@react-native-google-signin/google-signin");
      const { GoogleSignin } = GoogleSigninModule;
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const userInfo = await GoogleSignin.signIn();
      const tokens = await GoogleSignin.getTokens();
      idToken = tokens.idToken;
    } catch (err: any) {
      if (err.code === "ASYNC_OP_IN_PROGRESS") return null;
      throw err;
    }
  }

  if (!idToken) {
    throw new Error("Could not retrieve ID Token from Google Authentication.");
  }

  const backendResponse = await apiGoogleLogin({ idToken, role: role.toLowerCase() });
  return backendResponse;
};
