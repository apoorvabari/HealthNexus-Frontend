import React, { useRef, useState } from "react";
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import Toast from "react-native-toast-message";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { verifyEmail } from "../src/services/UserService";
import MathCaptcha, { MathCaptchaRef } from "../src/components/inputs/MathCaptcha";

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { token, email } = useLocalSearchParams<{ token?: string; email?: string }>();

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState("");
  const [captchaInput, setCaptchaInput] = useState("");
  const [captchaError, setCaptchaError] = useState("");

  const captchaRef = useRef<MathCaptchaRef>(null);

  const handleVerificationSubmit = async () => {
    setCaptchaError("");

    if (!token) {
      setMessage("Invalid verification link. No token provided.");
      Toast.show({
        type: "error",
        text1: "Invalid Link",
        text2: "No verification token found in link.",
      });
      return;
    }

    if (!captchaInput.trim()) {
      setCaptchaError("Please solve the captcha mathematical expression.");
      return;
    }

    const isValidCaptcha = captchaRef.current?.verify();
    if (!isValidCaptcha) {
      setCaptchaError("Incorrect answer. Please solve the math problem.");
      captchaRef.current?.refresh();
      Toast.show({
        type: "error",
        text1: "Captcha Failed",
        text2: "Incorrect answer. Try the new math problem.",
      });
      return;
    }

    try {
      setLoading(true);
      const res = await verifyEmail(token);
      setSuccess(true);
      setMessage(res.message || "Email verified successfully! You can now log in to your patient account.");
      Toast.show({
        type: "success",
        text1: "Email Verified",
        text2: "Your patient account is active. Please log in.",
      });
    } catch (err: any) {
      setSuccess(false);
      const errorMsg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to verify email. Token may be invalid or expired.";
      setMessage(errorMsg);
      Toast.show({
        type: "error",
        text1: "Verification Failed",
        text2: errorMsg,
      });
      captchaRef.current?.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={["#F8FAFC", "#E2E8F0"]}
        style={styles.gradient}
      >
        <View style={styles.card}>
          {success ? (
            <>
              <View style={[styles.iconCircle, styles.successCircle]}>
                <Ionicons name="checkmark-circle" size={48} color="#10B981" />
              </View>
              <Text style={styles.title}>Email Verified!</Text>
              <Text style={styles.subtitle}>{message}</Text>
              {email ? (
                <Text style={styles.emailText}>Verified Account: {email}</Text>
              ) : null}
              <TouchableOpacity
                style={styles.button}
                onPress={() => router.replace("/login?role=patient")}
              >
                <Text style={styles.buttonText}>Proceed to Patient Login</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={[styles.iconCircle, styles.verifyCircle]}>
                <Ionicons name="mail-open-outline" size={42} color="#0F766E" />
              </View>
              <Text style={styles.title}>Verify Patient Email</Text>
              <Text style={styles.subtitle}>
                Solve the security captcha mathematical expression below to confirm email verification.
              </Text>

              {email ? (
                <Text style={styles.emailBadge}>Account: {email}</Text>
              ) : null}

              <MathCaptcha
                ref={captchaRef}
                value={captchaInput}
                onChangeText={(text) => {
                  setCaptchaInput(text);
                  setCaptchaError("");
                }}
                error={captchaError}
                darkTheme={false}
              />

              {message && !success ? (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={16} color="#EF4444" />
                  <Text style={styles.errorBannerText}>{message}</Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleVerificationSubmit}
                disabled={loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.buttonText}>Verify Email Address</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => router.replace("/login?role=patient")}
              >
                <Text style={styles.backBtnText}>Back to Login</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
    width: "100%",
    maxWidth: 440,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 5,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  verifyCircle: {
    backgroundColor: "rgba(15, 118, 110, 0.1)",
  },
  successCircle: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 16,
  },
  emailBadge: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F766E",
    backgroundColor: "#E6FFFA",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 12,
  },
  emailText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#10B981",
    marginBottom: 20,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FEF2F2",
    padding: 10,
    borderRadius: 10,
    marginVertical: 10,
    width: "100%",
  },
  errorBannerText: {
    color: "#EF4444",
    fontSize: 13,
    flex: 1,
  },
  button: {
    backgroundColor: "#0F766E",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 28,
    width: "100%",
    alignItems: "center",
    marginTop: 14,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  backBtn: {
    marginTop: 16,
    paddingVertical: 8,
  },
  backBtnText: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "600",
  },
});
