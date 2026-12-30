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
  const [status, setStatus] = useState<
    | "idle"
    | "verifying"
    | "verified"
    | "already_verified"
    | "expired"
    | "invalid"
    | "network_error"
  >(queryToken ? "verifying" : "idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [resending, setResending] = useState(false);

  const handleVerify = async (tokenValue: string) => {
    const cleaned = tokenValue.trim();
    if (!cleaned) {
      setStatus("invalid");
      setStatusMessage("Please enter a valid verification token.");
      return;
    }

    try {
      setStatus("verifying");
      setStatusMessage("");
      const res = await verifyEmail(cleaned);
      const msg =
        res?.message || "You can now log in to your HealthNexus account.";
      if (msg.toLowerCase().includes("already verified")) {
        setStatus("already_verified");
        setStatusMessage(msg);
      } else {
        setStatus("verified");
        setStatusMessage("You can now log in to your HealthNexus account.");
      }
      Toast.show({
        type: "success",
        text1: "Email Verified Successfully!",
        text2: "You can now log in to your HealthNexus account.",
      });
    } catch (err: any) {
      if (!err?.response) {
        setStatus("network_error");
        setStatusMessage(
          "Unable to reach the HealthNexus server. Please check your internet connection and try again.",
        );
        return;
      }
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Verification failed. The token may have expired or already been used.";
      const lower = msg.toLowerCase();
      if (lower.includes("already verified")) {
        setStatus("already_verified");
      } else if (lower.includes("expired")) {
        setStatus("expired");
      } else {
        setStatus("invalid");
      }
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

              {(status === "verified" || status === "already_verified") && (
                <View style={{ alignItems: "center", paddingVertical: 8 }}>
                  <View style={styles.successBanner}>
                    <Ionicons
                      name="checkmark-circle"
                      size={24}
                      color="#15803D"
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.successText,
                          { fontSize: 16, fontWeight: "700", marginBottom: 4 },
                        ]}
                      >
                        {status === "already_verified"
                          ? "Email Already Verified"
                          : "Email Verified Successfully!"}
                      </Text>
                      <Text style={styles.successText}>
                        {statusMessage ||
                          "You can now log in to your HealthNexus account."}
                      </Text>
                    </View>
                  </View>
                  <PrimaryButton
                    title="Continue to Login"
                    onPress={() => router.replace("/select-portal")}
                    style={[styles.primaryBtn, { width: "100%", marginTop: 12 }]}
                  />
                </View>
              )}

              {(status === "expired" ||
                status === "invalid" ||
                status === "network_error") && (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={22} color="#DC2626" />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.errorText,
                        { fontWeight: "700", marginBottom: 2 },
                      ]}
                    >
                      {status === "expired"
                        ? "Verification Link Expired"
                        : status === "network_error"
                          ? "Connection Error"
                          : "Invalid Verification Link"}
                    </Text>
                    <Text style={styles.errorText}>{statusMessage}</Text>
                  </View>
                </View>
              )}

              {status === "network_error" && token.trim().length > 0 && (
                <PrimaryButton
                  title="Try Again"
                  onPress={() => handleVerify(token)}
                  style={[styles.primaryBtn, { marginBottom: 12 }]}
                />
              )}

              {status !== "verified" && status !== "already_verified" && (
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
