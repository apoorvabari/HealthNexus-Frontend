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
import PasswordInput from "../src/components/inputs/PasswordInput";
import PrimaryButton from "../src/components/buttons/PrimaryButton";
import { resetPassword, verifyResetToken } from "../src/services/UserService";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { token: queryToken, email: queryEmail } = useLocalSearchParams<{
    token?: string;
    email?: string;
  }>();

  const [email, setEmail] = useState(queryEmail || "");
  const [token, setToken] = useState(queryToken || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [tokenStatus, setTokenStatus] = useState<"checking" | "valid" | "invalid" | "idle">(
    queryToken ? "checking" : "idle",
  );
  const [errors, setErrors] = useState({
    email: "",
    token: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    if (queryEmail) setEmail(queryEmail);
    if (queryToken) {
      setToken(queryToken);
      setTokenStatus("checking");
      verifyResetToken(queryToken)
        .then((res) => {
          setTokenStatus(res?.valid ? "valid" : "invalid");
        })
        .catch(() => {
          setTokenStatus("invalid");
        });
    }
  }, [queryToken, queryEmail]);

  const handleSubmit = async () => {
    let valid = true;
    const newErrors = { email: "", token: "", newPassword: "", confirmPassword: "" };

    if (!email.trim()) {
      newErrors.email = "Email is required.";
      valid = false;
    } else if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email.trim())) {
      newErrors.email = "Enter a valid email address.";
      valid = false;
    }

    if (!token.trim()) {
      newErrors.token = "Reset token is required.";
      valid = false;
    }

    if (!newPassword) {
      newErrors.newPassword = "New password is required.";
      valid = false;
    } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/.test(newPassword)) {
      newErrors.newPassword = "8–64 chars: uppercase, lowercase, number & symbol.";
      valid = false;
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = "Confirm password is required.";
      valid = false;
    } else if (newPassword !== confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match.";
      valid = false;
    }

    setErrors(newErrors);
    if (!valid) return;

    try {
      setLoading(true);
      await resetPassword({
        email: email.trim(),
        token: token.trim(),
        newPassword,
        confirmPassword,
      });

      Toast.show({
        type: "success",
        text1: "Password Reset Successful",
        text2: "Your password has been updated. Please sign in.",
      });

      setTimeout(() => router.replace("/select-portal"), 1200);
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to reset password.";
      Toast.show({
        type: "error",
        text1: "Reset Failed",
        text2: message,
      });
    } finally {
      setLoading(false);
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
              onPress={() => router.replace("/select-portal")}
              activeOpacity={0.75}
            >
              <Ionicons name="arrow-back" size={16} color="#475569" />
              <Text style={styles.backText}>Back to Portals</Text>
            </TouchableOpacity>

            <View style={styles.card}>
              <Text style={styles.title}>Reset Your Password</Text>
              <Text style={styles.subtitle}>
                Enter your email, reset token, and new password below.
              </Text>

              {tokenStatus === "invalid" && (
                <View style={styles.warningBanner}>
                  <Ionicons name="alert-circle" size={18} color="#DC2626" />
                  <Text style={styles.warningText}>
                    This reset token is invalid or has expired. Request a new one from the login screen.
                  </Text>
                </View>
              )}

              <CustomInput
                label="Email Address *"
                placeholder="Enter your registered email"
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
                label="Reset Token *"
                placeholder="Paste your reset token"
                autoCapitalize="none"
                value={token}
                onChangeText={(text) => {
                  setToken(text);
                  setErrors({ ...errors, token: "" });
                }}
                error={errors.token}
                darkTheme={true}
              />

              <PasswordInput
                label="New Password *"
                placeholder="8–64 chars with Uppercase, Number & Symbol"
                value={newPassword}
                onChangeText={(text) => {
                  setNewPassword(text);
                  setErrors({ ...errors, newPassword: "" });
                }}
                error={errors.newPassword}
                darkTheme={true}
              />

              <PasswordInput
                label="Confirm New Password *"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);
                  setErrors({ ...errors, confirmPassword: "" });
                }}
                error={errors.confirmPassword}
                darkTheme={true}
              />

              <PrimaryButton
                title="Reset Password"
                onPress={handleSubmit}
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
  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    color: "#B91C1C",
    lineHeight: 18,
  },
  submitButton: {
    backgroundColor: "#059669",
    marginTop: 8,
  },
});
