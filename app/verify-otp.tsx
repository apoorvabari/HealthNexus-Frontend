import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  SafeAreaView,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import Toast from "react-native-toast-message";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import CustomInput from "../src/components/inputs/CustomInput";
import PrimaryButton from "../src/components/buttons/PrimaryButton";
import { verifyTwoFactor, resendTwoFactor } from "../src/services/UserService";
import { saveSession } from "../src/storage/AuthStorage";

export default function VerifyOtpScreen() {
  const router = useRouter();
  const { email: queryEmail, role: queryRole } = useLocalSearchParams<{
    email?: string;
    role?: string;
  }>();

  const [email, setEmail] = useState(queryEmail || "");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  // Timestamp-based countdown so backgrounding or re-renders never drift or block verification.
  const RESEND_COOLDOWN_SECONDS = 60;
  const [cooldownEndsAt, setCooldownEndsAt] = useState<number>(
    () => Date.now() + RESEND_COOLDOWN_SECONDS * 1000,
  );
  const [cooldown, setCooldown] = useState<number>(RESEND_COOLDOWN_SECONDS);
  const [statusMessage, setStatusMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const [errors, setErrors] = useState({ email: "", otp: "" });

  useEffect(() => {
    const updateRemaining = () => {
      const remaining = Math.max(
        0,
        Math.ceil((cooldownEndsAt - Date.now()) / 1000),
      );
      setCooldown(remaining);
    };
    updateRemaining();
    const interval = setInterval(updateRemaining, 1000);
    return () => clearInterval(interval);
  }, [cooldownEndsAt]);

  const roleKey = (queryRole || "").toLowerCase().trim();

  const navigateByRole = (responseRole: string) => {
    if (responseRole === "PATIENT") {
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
  };

  const handleVerify = async () => {
    if (loading) return;
    setStatusMessage(null);

    const newErrors = { email: "", otp: "" };
    let valid = true;

    if (!email.trim()) {
      newErrors.email = "Email is required.";
      valid = false;
    }
    if (!otp.trim()) {
      newErrors.otp = "Verification code is required.";
      valid = false;
    }

    setErrors(newErrors);
    if (!valid) return;

    try {
      setLoading(true);
      const response = await verifyTwoFactor({
        email: email.trim(),
        otp: otp.trim(),
      });

      const responseRole = (response.role || "")
        .toUpperCase()
        .replace("ROLE_", "");

      if (roleKey && responseRole !== roleKey.toUpperCase()) {
        Toast.show({
          type: "error",
          text1: "Invalid Portal",
          text2: `You are a ${responseRole}, please login through the ${responseRole.toLowerCase()} portal.`,
        });
        setLoading(false);
        return;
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
      }

      Toast.show({
        type: "success",
        text1: "Verification Successful",
        text2: response.message || "Welcome to your workspace!",
      });

      setTimeout(() => {
        navigateByRole(responseRole);
      }, 600);
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        error?.message ||
        "Invalid or expired verification code.";
      setStatusMessage({ type: "error", text: message });
      Toast.show({
        type: "error",
        text1: "Verification Failed",
        text2: message,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0) return;
    if (!email.trim()) {
      setErrors((prev) => ({ ...prev, email: "Email is required to resend OTP." }));
      return;
    }
    setStatusMessage(null);
    try {
      setResending(true);
      const res = await resendTwoFactor(email.trim());
      const msg =
        res?.message || "A new verification code has been sent to your email.";
      setCooldownEndsAt(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStatusMessage({ type: "success", text: msg });
      Toast.show({
        type: "success",
        text1: "OTP Resent",
        text2: msg,
      });
    } catch (error: any) {
      const errMsg =
        error?.response?.data?.message || "Unable to resend verification code.";
      setStatusMessage({ type: "error", text: errMsg });
      Toast.show({
        type: "error",
        text1: "Resend Failed",
        text2: errMsg,
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient
        colors={["#F8FAFC", "#F1F5F9", "#E2E8F0"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientContainer}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardView}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              activeOpacity={0.75}
            >
              <Ionicons name="arrow-back" size={16} color="#475569" />
              <Text style={styles.backText}>Back to Login</Text>
            </TouchableOpacity>

            <View style={styles.card}>
              <View style={styles.badge}>
                <Ionicons name="shield-checkmark" size={14} color="#0284C7" />
                <Text style={styles.badgeText}>TWO-FACTOR VERIFICATION</Text>
              </View>

              <Text style={styles.title}>Enter Verification Code</Text>
              <Text style={styles.subtitle}>
                We sent a 6-digit OTP code to your registered email address.
              </Text>

              <CustomInput
                label="Email Address *"
                placeholder="Enter your email"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  setErrors({ ...errors, email: "" });
                }}
                error={errors.email}
                darkTheme={true}
              />

              <CustomInput
                label="6-Digit OTP Code *"
                placeholder="Enter 6-digit code"
                keyboardType="number-pad"
                maxLength={6}
                value={otp}
                onChangeText={(text) => {
                  setOtp(text);
                  setErrors({ ...errors, otp: "" });
                }}
                error={errors.otp}
                darkTheme={true}
              />

              {statusMessage ? (
                <View
                  style={[
                    styles.statusBanner,
                    statusMessage.type === "error"
                      ? styles.statusBannerError
                      : styles.statusBannerSuccess,
                  ]}
                >
                  <Ionicons
                    name={
                      statusMessage.type === "error"
                        ? "alert-circle"
                        : "checkmark-circle"
                    }
                    size={18}
                    color={
                      statusMessage.type === "error" ? "#DC2626" : "#059669"
                    }
                  />
                  <Text
                    style={[
                      styles.statusBannerText,
                      {
                        color:
                          statusMessage.type === "error"
                            ? "#B91C1C"
                            : "#047857",
                      },
                    ]}
                  >
                    {statusMessage.text}
                  </Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={[
                  styles.resendBtn,
                  (resending || cooldown > 0) && styles.resendBtnDisabled,
                ]}
                onPress={handleResend}
                disabled={resending || cooldown > 0}
                activeOpacity={0.75}
              >
                <Ionicons name="refresh-outline" size={16} color="#0284C7" />
                <Text style={styles.resendText}>
                  {resending
                    ? "Sending new code..."
                    : cooldown > 0
                      ? `Resend OTP in ${cooldown}s`
                      : "Resend OTP"}
                </Text>
              </TouchableOpacity>

              <PrimaryButton
                title="Verify & Sign In"
                onPress={handleVerify}
                loading={loading}
                style={styles.submitButton}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  gradientContainer: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 32,
    maxWidth: 480,
    width: "100%",
    alignSelf: "center",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "rgba(0, 0, 0, 0.04)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.08)",
  },
  backText: {
    color: "#475569",
    fontSize: 13,
    fontWeight: "600",
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 6,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: "rgba(2, 132, 199, 0.1)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 14,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#0284C7",
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 20,
    lineHeight: 20,
  },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  statusBannerError: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
  },
  statusBannerSuccess: {
    backgroundColor: "#ECFDF5",
    borderColor: "#A7F3D0",
  },
  statusBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  resendBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "rgba(2, 132, 199, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(2, 132, 199, 0.25)",
    marginBottom: 16,
  },
  resendBtnDisabled: {
    opacity: 0.6,
  },
  resendText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0284C7",
  },
  submitButton: {
    backgroundColor: "#0284C7",
  },
});
