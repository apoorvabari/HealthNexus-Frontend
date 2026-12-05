import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import Toast from "react-native-toast-message";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import CustomInput from "../src/components/inputs/CustomInput";
import PrimaryButton from "../src/components/buttons/PrimaryButton";
import { verifyEmail, resendVerification } from "../src/services/UserService";

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { token: queryToken, email: queryEmail } = useLocalSearchParams<{
    token?: string;
    email?: string;
  }>();

  const [token, setToken] = useState(queryToken || "");
  const [email, setEmail] = useState(queryEmail || "");
  const [status, setStatus] = useState<"idle" | "verifying" | "verified" | "error">(
    queryToken ? "verifying" : "idle",
  );
  const [statusMessage, setStatusMessage] = useState("");
  const [resending, setResending] = useState(false);

  const handleVerify = async (tokenValue: string) => {
    const cleaned = tokenValue.trim();
    if (!cleaned) {
      setStatus("error");
      setStatusMessage("Please enter a valid verification token.");
      return;
    }

    try {
      setStatus("verifying");
      setStatusMessage("");
      const res = await verifyEmail(cleaned);
      setStatus("verified");
      setStatusMessage(
        res?.message || "Email verified successfully. You can now sign in.",
      );
      Toast.show({
        type: "success",
        text1: "Email Verified",
        text2: "Your account is verified. Redirecting to portal selection...",
      });
      setTimeout(() => router.replace("/select-portal"), 1800);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Verification failed. The token may have expired or already been used.";
      setStatus("error");
      setStatusMessage(msg);
      Toast.show({
        type: "error",
        text1: "Verification Failed",
        text2: msg,
      });
    }
  };

  useEffect(() => {
    if (queryEmail) setEmail(queryEmail);
    if (queryToken) {
      setToken(queryToken);
      handleVerify(queryToken);
    }
  }, [queryToken, queryEmail]);

  const handleResend = async () => {
    if (!email.trim()) {
      Toast.show({
        type: "error",
        text1: "Email Required",
        text2: "Enter your registered email address to receive a new link.",
      });
      return;
    }
    try {
      setResending(true);
      const res = await resendVerification(email.trim());
      Toast.show({
        type: "success",
        text1: "Verification Email Sent",
        text2:
          res?.message ||
          "If an unverified account exists, a new verification link has been sent.",
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Unable to resend verification email.";
      Toast.show({
        type: "error",
        text1: "Resend Failed",
        text2: msg,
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
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.replace("/select-portal")}
              activeOpacity={0.75}
            >
              <Ionicons name="arrow-back" size={16} color="#475569" />
              <Text style={styles.backText}>Back to Portals</Text>
            </TouchableOpacity>

            <View style={styles.card}>
              <Text style={styles.title}>Verify Your Email</Text>
              <Text style={styles.subtitle}>
                Confirm ownership of your email address to activate your HealthNexus account.
              </Text>

              {status === "verifying" && (
                <View style={styles.infoBanner}>
                  <ActivityIndicator size="small" color="#0284C7" />
                  <Text style={styles.infoText}>Verifying your email...</Text>
                </View>
              )}

              {status === "verified" && (
                <View style={styles.successBanner}>
                  <Ionicons name="checkmark-circle" size={20} color="#15803D" />
                  <Text style={styles.successText}>{statusMessage}</Text>
                </View>
              )}

              {status === "error" && (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={20} color="#DC2626" />
                  <Text style={styles.errorText}>{statusMessage}</Text>
                </View>
              )}

              {status !== "verified" && (
                <>
                  <CustomInput
                    label="Verification Token"
                    placeholder="Paste token from your verification email"
                    autoCapitalize="none"
                    value={token}
                    onChangeText={setToken}
                    darkTheme={true}
                  />

                  <PrimaryButton
                    title="Verify Email"
                    onPress={() => handleVerify(token)}
                    loading={status === "verifying"}
                    style={styles.primaryBtn}
                  />

                  <View style={styles.divider} />

                  <CustomInput
                    label="Need a new verification link?"
                    placeholder="Enter your registered email"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={email}
                    onChangeText={setEmail}
                    darkTheme={true}
                  />

                  <TouchableOpacity
                    onPress={handleResend}
                    disabled={resending}
                    style={styles.resendBtn}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.resendBtnText}>
                      {resending ? "Sending..." : "Resend Verification Email"}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  gradientContainer: { flex: 1 },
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
    marginBottom: 20,
    alignSelf: "flex-start",
    backgroundColor: "rgba(0, 0, 0, 0.04)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.08)",
  },
  backText: { color: "#475569", fontSize: 13, fontWeight: "600" },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  title: { fontSize: 26, fontWeight: "800", color: "#0F172A", marginBottom: 6 },
  subtitle: { fontSize: 14, color: "#475569", marginBottom: 18, lineHeight: 20 },
  infoBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#E0F2FE",
    marginBottom: 14,
  },
  infoText: { color: "#0369A1", fontSize: 13, fontWeight: "600", flex: 1 },
  successBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#DCFCE7",
    marginBottom: 14,
  },
  successText: { color: "#15803D", fontSize: 13, fontWeight: "600", flex: 1 },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#FEE2E2",
    marginBottom: 14,
  },
  errorText: { color: "#B91C1C", fontSize: 13, fontWeight: "600", flex: 1 },
  primaryBtn: { backgroundColor: "#10B981", marginTop: 8 },
  divider: {
    height: 1,
    backgroundColor: "rgba(15, 23, 42, 0.08)",
    marginVertical: 20,
  },
  resendBtn: {
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#10B981",
    marginTop: 6,
  },
  resendBtnText: { color: "#059669", fontSize: 14, fontWeight: "700" },
});
