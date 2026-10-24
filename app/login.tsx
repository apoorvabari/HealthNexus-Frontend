import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Animated,
  Dimensions,
  Image,
  useWindowDimensions,
} from "react-native";
import Toast from "react-native-toast-message";

import PrimaryButton from "../src/components/buttons/PrimaryButton";
import CustomInput from "../src/components/inputs/CustomInput";
import MathCaptcha, { MathCaptchaRef } from "../src/components/inputs/MathCaptcha";
import PasswordInput from "../src/components/inputs/PasswordInput";
import { processPostLogin, signInWithGoogle } from "../src/services/AuthUtils";
import { login, requestPasswordReset, resendVerification, verifyTwoFactor, resendTwoFactorOtp } from "../src/services/UserService";
import LoadingIndicator from "../src/components/ui/LoadingIndicator";

interface ThemeConfig {
  color: string;
  gradientColors: [string, string];
  title: string;
  subtitle: string;
  loginButtonTitle: string;
  signupText: string;
  signupRoute: string;
  borderColor: string;
  glowColor: string;
}

export default function UnifiedLoginScreen() {
  const router = useRouter();
  const { height: windowHeight } = useWindowDimensions();
  const isSmallScreen = windowHeight < 700;
  const { role: queryRole } = useLocalSearchParams<{ role?: string }>();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [useCaptchaOverride, setUseCaptchaOverride] = useState(false);
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaChallengeId, setCaptchaChallengeId] = useState("");
  const [verificationMode, setVerificationMode] = useState<"CAPTCHA" | "EMAIL">("CAPTCHA");
  const [isCaptchaVerified, setIsCaptchaVerified] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const captchaRef = React.useRef<MathCaptchaRef>(null);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errors, setErrors] = useState({ email: "", password: "", captcha: "" });

  const handleGoogleLogin = async () => {
    if (loading || googleLoading) return;
    try {
      setGoogleLoading(true);
      const effectiveRole = roleKey || "patient";
      const response = await signInWithGoogle(effectiveRole);
      if (response) {
        await processPostLogin({
          response,
          currentRoleKey: roleKey,
          router,
          setErrorModalConfig,
          setErrorModalVisible,
        });
      }
    } catch (error: any) {
      if (error?.code === "auth/popup-closed-by-user" || error?.code === "auth/cancelled-popup-request") {
        return;
      }
      const message = error?.response?.data?.message || error?.message || "Google Sign-In failed.";
      Toast.show({
        type: "error",
        text1: "Google Sign-In Failed",
        text2: message,
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetErrors, setResetErrors] = useState({ email: "", newPassword: "", confirmPassword: "" });

  const [errorModalVisible, setErrorModalVisible] = useState(false);
  const [errorModalConfig, setErrorModalConfig] = useState<{
    title: string;
    message: string;
    type: "ROLE_MISMATCH" | "CREDENTIALS_ERROR" | "BLOCKED" | "GENERAL";
    suggestedRole?: string;
  }>({
    title: "",
    message: "",
    type: "GENERAL",
  });

  // Two-Factor Authentication (2FA) State
  const [twoFactorModalVisible, setTwoFactorModalVisible] = useState(false);
  const [twoFactorEmail, setTwoFactorEmail] = useState("");
  const [twoFactorOtp, setTwoFactorOtp] = useState("");
  const [twoFactorError, setTwoFactorError] = useState("");
  const [twoFactorVerifying, setTwoFactorVerifying] = useState(false);
  const [twoFactorResending, setTwoFactorResending] = useState(false);

  const handleVerifyTwoFactorOtp = async () => {
    const cleanOtp = twoFactorOtp.trim();
    if (!cleanOtp || cleanOtp.length < 6) {
      setTwoFactorError("Please enter the complete 6-digit code.");
      return;
    }
    try {
      setTwoFactorVerifying(true);
      setTwoFactorError("");
      const verifyRes = await verifyTwoFactor({
        email: twoFactorEmail,
        otp: cleanOtp,
      });

      setTwoFactorModalVisible(false);
      await processPostLogin({
        response: verifyRes,
        currentRoleKey: roleKey,
        router,
        setErrorModalConfig,
        setErrorModalVisible,
      });
    } catch (err: any) {
      setTwoFactorError(
        err?.response?.data?.message || err?.message || "Invalid or expired verification code."
      );
    } finally {
      setTwoFactorVerifying(false);
    }
  };

  const handleResendTwoFactorOtp = async () => {
    try {
      setTwoFactorResending(true);
      setTwoFactorError("");
      await resendTwoFactorOtp(twoFactorEmail);
      Toast.show({
        type: "success",
        text1: "Code Resent",
        text2: "A new 6-digit verification code was sent to your email.",
      });
    } catch (err: any) {
      setTwoFactorError(
        err?.response?.data?.message || err?.message || "Failed to resend verification code."
      );
    } finally {
      setTwoFactorResending(false);
    }
  };

  const roleKey = (queryRole || "").toLowerCase().trim();

  // Animations
  const [logoFade] = useState(() => new Animated.Value(1));
  const [logoSlide] = useState(() => new Animated.Value(-15));
  const [formFade] = useState(() => new Animated.Value(1));
  const [formSlide] = useState(() => new Animated.Value(20));
  const [bgScale] = useState(() => new Animated.Value(1.05));
  const [bgTranslateX] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.stagger(120, [
      Animated.parallel([
        Animated.timing(logoFade, { toValue: 1, duration: 600, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(logoSlide, { toValue: 0, duration: 600, useNativeDriver: Platform.OS !== "web" })
      ]),
      Animated.parallel([
        Animated.timing(formFade, { toValue: 1, duration: 600, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(formSlide, { toValue: 0, duration: 600, useNativeDriver: Platform.OS !== "web" })
      ])
    ]).start();
  }, [logoFade, logoSlide, formFade, formSlide]);

  let theme: ThemeConfig = {
    color: "#0d9488",
    gradientColors: ["#0d9488", "#14b8a6"],
    title: "Patient Sign In",
    subtitle: "Access your medical history, doctors & appointments",
    loginButtonTitle: "Sign In to Patient Portal",
    signupText: "New Patient? Register Here",
    signupRoute: "/patient/register",
    borderColor: "rgba(13, 148, 136, 0.3)",
    glowColor: "rgba(13, 148, 136, 0.15)",
  };

  if (roleKey === "patient") {
    theme = {
      color: "#0d9488",
      gradientColors: ["#0d9488", "#14b8a6"],
      title: "Patient Sign In",
      subtitle: "Access your medical history, doctors & appointments",
      loginButtonTitle: "Sign In to Patient Portal",
      signupText: "New Patient? Register Here",
      signupRoute: "/patient/register",
      borderColor: "rgba(13, 148, 136, 0.3)",
      glowColor: "rgba(13, 148, 136, 0.15)",
    };
  } else if (roleKey === "doctor") {
    theme = {
      color: "#2563eb",
      gradientColors: ["#2563eb", "#3b82f6"],
      title: "Doctor Sign In",
      subtitle: "Manage daily schedules, view patient records & write prescriptions",
      loginButtonTitle: "Sign In to Doctor Console",
      signupText: "New Doctor? Register Here",
      signupRoute: "/doctor/register",
      borderColor: "rgba(37, 99, 235, 0.3)",
      glowColor: "rgba(37, 99, 235, 0.15)",
    };
  } else if (roleKey === "receptionist") {
    theme = {
      color: "#7c3aed",
      gradientColors: ["#7c3aed", "#8b5cf6"],
      title: "Receptionist Sign In",
      subtitle: "Manage front desk registration & schedule appointments",
      loginButtonTitle: "Sign In to Reception Desk",
      signupText: "New Receptionist? Register Here",
      signupRoute: "/receptionist/register",
      borderColor: "rgba(124, 58, 237, 0.3)",
      glowColor: "rgba(124, 58, 237, 0.15)",
    };
  } else if (roleKey === "admin") {
    theme = {
      color: "#0284c7",
      gradientColors: ["#0284c7", "#0ea5e9"],
      title: "Admin Sign In",
      subtitle: "System configuration & infrastructure management",
      loginButtonTitle: "Sign In to Admin Console",
      signupText: "",
      signupRoute: "",
      borderColor: "rgba(2, 132, 199, 0.3)",
      glowColor: "rgba(2, 132, 199, 0.15)",
    };
  }

  const getRoleIcon = (): { name: keyof typeof MaterialCommunityIcons.glyphMap; color: string; bgColor: string } => {
    switch (roleKey) {
      case "admin": return { name: "shield-account", color: "#0284c7", bgColor: "#e0f2fe" };
      case "doctor": return { name: "doctor", color: "#2563eb", bgColor: "#dbeafe" };
      case "receptionist": return { name: "desk", color: "#7c3aed", bgColor: "#ede9fe" };
      case "patient": return { name: "hospital-box", color: "#0d9488", bgColor: "#ccfbf1" };
      default: return { name: "hospital-box", color: "#0d9488", bgColor: "#ccfbf1" };
    }
  };
  const roleIcon = getRoleIcon();

  const handleResetPassword = async () => {
    const email = resetEmail.trim();
    const newErrors = { email: "", newPassword: "", confirmPassword: "" };

    if (!email) {
      newErrors.email = "Email is required.";
    } else if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)) {
      newErrors.email = "Enter a valid email address.";
    }

    setResetErrors(newErrors);
    if (newErrors.email) return;

    try {
      setResetLoading(true);
      await requestPasswordReset(email);
      Toast.show({
        type: "success",
        text1: "Reset Link Sent",
        text2: "Check your email for the password reset link.",
      });
      setShowResetModal(false);
      setResetEmail("");
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Request Failed",
        text2: error?.response?.data?.message || error?.message || "Unable to send reset link.",
      });
    } finally {
      setResetLoading(false);
    }
  };

  const handleResendEmail = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrors((prev) => ({ ...prev, email: "Email is required to resend link." }));
      Toast.show({
        type: "error",
        text1: "Email Required",
        text2: "Please enter your email address to receive the verification link.",
      });
      return;
    }
    try {
      setResendingEmail(true);
      await resendVerification(trimmedEmail);
      Toast.show({
        type: "success",
        text1: "Verification Link Sent",
        text2: `A new verification link has been sent to ${trimmedEmail}`,
      });
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Resend Failed",
        text2: error?.response?.data?.message || error?.message || "Unable to send verification email.",
      });
    } finally {
      setResendingEmail(false);
    }
  };

  const handleLogin = async () => {
    if (loading) return;

    let valid = true;
    const newErrors = { email: "", password: "", captcha: "" };

    if (!email.trim()) {
      newErrors.email = "Email is required.";
      valid = false;
    } else if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email.trim())) {
      newErrors.email = "Enter a valid email address.";
      valid = false;
    }

    if (!password.trim()) {
      newErrors.password = "Password is required.";
      valid = false;
    }

    if (verificationMode === "CAPTCHA") {
      const isVerified = captchaRef.current?.verify() ?? isCaptchaVerified;
      if (!captchaAnswer.trim() || !isVerified) {
        newErrors.captcha = "Please solve the Math CAPTCHA correctly.";
        valid = false;
      }
    }

    setErrors(newErrors);

    if (!valid) {
      if (verificationMode === "CAPTCHA" && (!captchaAnswer.trim() || !(captchaRef.current?.verify() ?? isCaptchaVerified))) {
        Toast.show({
          type: "error",
          text1: "CAPTCHA Verification Failed",
          text2: "Incorrect or missing Math CAPTCHA answer. Please solve it correctly to sign in.",
        });
      } else {
        Toast.show({
          type: "error",
          text1: "Validation Error",
          text2: "Please correct the highlighted fields.",
        });
      }
      return;
    }

    try {
      setLoading(true);

      const loginPayload: any = {
        email: email.trim(),
        password: password.trim(),
      };

      if (verificationMode === "CAPTCHA") {
        loginPayload.captchaChallengeId = captchaChallengeId;
        loginPayload.captchaAnswer = captchaAnswer.trim();
      }

      const response = await login(loginPayload);

      if (response?.twoFactorRequired) {
        setTwoFactorEmail(loginPayload.email);
        setTwoFactorOtp("");
        setTwoFactorError("");
        setTwoFactorModalVisible(true);
        setLoading(false);
        Toast.show({
          type: "info",
          text1: "2FA Verification Required",
          text2: "A 6-digit verification code has been sent to your email.",
        });
        return;
      }

      await processPostLogin({
        response,
        currentRoleKey: roleKey,
        router,
        setErrorModalConfig,
        setErrorModalVisible,
      });
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        error?.message ||
        "Unable to login. Please check your email and password.";
      const isBlocked = message.toLowerCase().includes("blocked");
      const isEmailNotFound = message.toLowerCase().includes("email not found");
      const isIncorrectPassword = message.toLowerCase().includes("incorrect password") || message.toLowerCase().includes("invalid password");
      const isCaptchaError = message.toLowerCase().includes("captcha");
      const isVerify = message.toLowerCase().includes("verify");

      let errorTitle = "Login Failed";
      let errorType: "BLOCKED" | "CREDENTIALS_ERROR" | "GENERAL" = "CREDENTIALS_ERROR";

      if (isBlocked) {
        errorTitle = "Account Access Blocked";
        errorType = "BLOCKED";
      } else if (isEmailNotFound) {
        errorTitle = "Email Not Found";
        setErrors((prev) => ({ ...prev, email: "No account registered with this email address." }));
      } else if (isIncorrectPassword) {
        errorTitle = "Incorrect Password";
        setErrors((prev) => ({ ...prev, password: "Password is incorrect. Please try again." }));
      } else if (isCaptchaError) {
        errorTitle = "CAPTCHA Verification Failed";
        setErrors((prev) => ({ ...prev, captcha: message }));
      } else if (isVerify) {
        errorTitle = "Email Verification Required";
        setUseCaptchaOverride(true);
      }

      setErrorModalConfig({
        title: errorTitle,
        message: message,
        type: errorType,
      });
      setErrorModalVisible(true);

      Toast.show({
        type: "error",
        text1: errorTitle,
        text2: message,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardAvoidingView}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>

          {/* Top Navigation / Portal Switcher */}
          <Animated.View style={[styles.topNav, { opacity: logoFade, transform: [{ translateY: logoSlide }] }]}>
            <TouchableOpacity
              style={[styles.backButton, { backgroundColor: roleIcon.bgColor }]}
              onPress={() => router.replace("/select-portal")}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={18} color={theme.color} />
              <Text style={[styles.backButtonText, { color: theme.color }]}>Change Portal</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Brand Header */}
          <Animated.View style={[styles.brandHeader, { opacity: logoFade, transform: [{ translateY: logoSlide }] }]}>
            <View style={[styles.logoBadge, { backgroundColor: roleIcon.bgColor }]}>
              <MaterialCommunityIcons name={roleIcon.name} size={32} color={roleIcon.color} />
            </View>
            <Text style={styles.brandTitle}>
              Health<Text style={{ color: theme.color }}>Nexus</Text>
            </Text>
            <Text style={styles.brandSubtitle}>Secure Healthcare Portal</Text>
          </Animated.View>

          {/* Main Authentication Card */}
          <Animated.View style={[styles.card, { borderColor: theme.borderColor, opacity: formFade, transform: [{ translateY: formSlide }] }]}>
            <View style={{ alignItems: "center", marginBottom: 24 }}>
              <Text style={styles.cardTitle}>{theme.title}</Text>
              <Text style={styles.cardSubtitle}>{theme.subtitle}</Text>
            </View>

            {/* Email Field */}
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
              containerStyle={{ marginBottom: 16 }}
            />

            {/* Password Field */}
            <PasswordInput
              label="Password *"
              placeholder="Enter your password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setErrors({ ...errors, password: "" });
              }}
              error={errors.password}
              darkTheme={true}
              containerStyle={{ marginBottom: 16 }}
            />

            {/* Verification Option Selector */}
            <View style={[styles.inputGroup, { marginBottom: 16 }]}>
              <Text style={styles.label}>Verification Option</Text>
              <View style={styles.toggleRow}>
                <TouchableOpacity
                  style={[styles.toggleBtn, verificationMode === "CAPTCHA" && styles.toggleBtnActive]}
                  onPress={() => {
                    setVerificationMode("CAPTCHA");
                    setErrors({ ...errors, captcha: "" });
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="calculator-outline"
                    size={16}
                    color={verificationMode === "CAPTCHA" ? theme.color : "#64748b"}
                  />
                  <Text style={[styles.toggleText, verificationMode === "CAPTCHA" && [styles.toggleTextActive, { color: theme.color }]]}>
                    Verify via Captcha
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.toggleBtn, verificationMode === "EMAIL" && styles.toggleBtnActive]}
                  onPress={() => {
                    setVerificationMode("EMAIL");
                    setErrors({ ...errors, captcha: "" });
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="mail-outline"
                    size={16}
                    color={verificationMode === "EMAIL" ? theme.color : "#64748b"}
                  />
                  <Text style={[styles.toggleText, verificationMode === "EMAIL" && [styles.toggleTextActive, { color: theme.color }]]}>
                    Verify via Email
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {verificationMode === "CAPTCHA" ? (
              <View style={{ marginBottom: 16 }}>
                <MathCaptcha
                  ref={captchaRef}
                  value={captchaAnswer}
                  onChangeText={(text) => {
                    setCaptchaAnswer(text);
                    setErrors({ ...errors, captcha: "" });
                  }}
                  onCaptchaChange={(cid) => setCaptchaChallengeId(cid)}
                  onVerify={(isValid) => setIsCaptchaVerified(isValid)}
                  error={errors.captcha}
                  darkTheme={true}
                />
              </View>
            ) : (
              <View style={styles.emailVerificationBox}>
                <View style={styles.emailVerificationHeader}>
                  <Ionicons name="mail-unread-outline" size={16} color={theme.color} style={{ marginRight: 6 }} />
                  <Text style={styles.emailVerificationTitle}>Email Verification</Text>
                </View>
                <Text style={styles.emailVerificationSubtitle}>
                  Sign in directly or resend the verification link to your email inbox if required.
                </Text>
                <TouchableOpacity
                  style={[styles.resendBtn, { backgroundColor: theme.color }]}
                  onPress={handleResendEmail}
                  disabled={resendingEmail}
                  activeOpacity={0.8}
                >
                  <Ionicons name="send-outline" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.resendBtnText}>
                    {resendingEmail ? "Sending Link..." : "Resend Verification Link"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Forgot Password Row */}
            <View style={styles.forgotRow}>
              <TouchableOpacity
                onPress={() => {
                  setResetEmail(email);
                  setShowResetModal(true);
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.forgotText, { color: theme.color }]}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>

            {/* Primary Action Button */}
            <TouchableOpacity
              onPress={handleLogin}
              activeOpacity={0.8}
              style={[styles.loginBtnWrapper, { shadowColor: theme.color }]}
            >
              <LinearGradient
                colors={theme.gradientColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.gradientLoginBtn}
              >
                <View style={styles.loginBtnInner}>
                  <Ionicons name="log-in-outline" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                  <Text style={styles.primaryButtonText}>
                    {loading ? "Signing In..." : theme.loginButtonTitle}
                  </Text>
                  {!loading && <Ionicons name="arrow-forward" size={16} color="#FFFFFF" style={{ marginLeft: 8 }} />}
                </View>
              </LinearGradient>
            </TouchableOpacity>

            {/* Divider */}
            <View style={styles.dividerContainer}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Social Google Sign In */}
            <TouchableOpacity
              style={styles.googleButton}
              onPress={handleGoogleLogin}
              disabled={googleLoading || loading}
              activeOpacity={0.7}
            >
              <Text style={styles.googleG}>G</Text>
              <Text style={styles.googleButtonText}>
                {googleLoading ? "Connecting to Google..." : "Continue with Google"}
              </Text>
            </TouchableOpacity>

            {/* Footer Registration Link */}
            {theme.signupRoute && theme.signupText ? (
              <View style={styles.footerRow}>
                <Text style={styles.footerText}>
                  {theme.signupText.split("? ")[0]}?{" "}
                </Text>
                <TouchableOpacity onPress={() => router.push(theme.signupRoute as any)} activeOpacity={0.8}>
                  <Text style={[styles.footerLink, { color: theme.color }]}>
                    {theme.signupText.split("? ")[1] || "Register"}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

          </Animated.View>

          {/* Global Trust Footer */}
          <View style={styles.trustFooter}>
            <Ionicons name="shield-checkmark" size={14} color={theme.color} style={{ marginRight: 6 }} />
            <Text style={styles.trustFooterText}>Secure • Reliable • Healthier Tomorrow</Text>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>

      {/* Reset Modal */}
      <Modal
        visible={showResetModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowResetModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Reset Your Password</Text>
              <TouchableOpacity
                onPress={() => setShowResetModal(false)}
                style={styles.modalCloseIconBtn}
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSubtitle}>
              Enter your account email. We will send you a secure password reset link.
            </Text>

            <CustomInput
              label="Account Email *"
              placeholder="user@healthnexus.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={resetEmail}
              onChangeText={(text) => {
                setResetEmail(text);
                setResetErrors({ ...resetErrors, email: "" });
              }}
              error={resetErrors.email}
              darkTheme={true}
            />

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowResetModal(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <PrimaryButton
                title="Send Reset Link"
                onPress={handleResetPassword}
                loading={resetLoading}
                style={[styles.modalSubmitButton, { backgroundColor: theme.color }]}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Two-Factor Authentication (2FA) Modal */}
      <Modal
        visible={twoFactorModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setTwoFactorModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Ionicons name="shield-checkmark" size={22} color={theme.color} style={{ marginRight: 8 }} />
                <Text style={styles.modalTitle}>Two-Factor Verification</Text>
              </View>
              <TouchableOpacity
                onPress={() => setTwoFactorModalVisible(false)}
                style={styles.modalCloseIconBtn}
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              Two-Factor Authentication is active on your account. Enter the 6-digit code sent to{" "}
              <Text style={{ fontWeight: "700", color: "#E2E8F0" }}>{twoFactorEmail}</Text>.
            </Text>

            <CustomInput
              label="6-Digit Verification Code *"
              placeholder="e.g. 123456"
              keyboardType="number-pad"
              maxLength={6}
              value={twoFactorOtp}
              onChangeText={(text) => {
                setTwoFactorOtp(text.replace(/\D/g, ""));
                setTwoFactorError("");
              }}
              error={twoFactorError}
              darkTheme={true}
            />

            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4, marginBottom: 16 }}>
              <Text style={{ fontSize: 13, color: "#94A3B8" }}>Didn't receive the code?</Text>
              <TouchableOpacity
                onPress={handleResendTwoFactorOtp}
                disabled={twoFactorResending}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: theme.color }}>
                  {twoFactorResending ? "Resending..." : "Resend Code"}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setTwoFactorModalVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <PrimaryButton
                title={twoFactorVerifying ? "Verifying..." : "Verify & Sign In"}
                onPress={handleVerifyTwoFactorOtp}
                loading={twoFactorVerifying}
                style={[styles.modalSubmitButton, { backgroundColor: theme.color }]}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Interactive Authentication Error Popup Modal */}
      <Modal
        visible={errorModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setErrorModalVisible(false)}
      >
        <View style={styles.errorModalOverlay}>
          <View style={styles.errorModalCard}>
            <View style={[
              styles.errorModalIconBadge,
              { backgroundColor: errorModalConfig.type === "ROLE_MISMATCH" ? "#FEF3C7" : "#FEE2E2" }
            ]}>
              <Ionicons
                name={
                  errorModalConfig.type === "ROLE_MISMATCH"
                    ? "swap-horizontal"
                    : errorModalConfig.type === "BLOCKED"
                      ? "lock-closed"
                      : "alert-circle"
                }
                size={28}
                color={errorModalConfig.type === "ROLE_MISMATCH" ? "#D97706" : "#DC2626"}
              />
            </View>

            <Text style={styles.errorModalTitle}>{errorModalConfig.title}</Text>
            <Text style={styles.errorModalMessage}>{errorModalConfig.message}</Text>

            <View style={styles.errorModalButtonColumn}>
              {errorModalConfig.type === "ROLE_MISMATCH" && errorModalConfig.suggestedRole ? (
                <TouchableOpacity
                  style={[styles.errorPrimaryBtn, { backgroundColor: theme.color }]}
                  onPress={() => {
                    setErrorModalVisible(false);
                    router.replace(`/login?role=${errorModalConfig.suggestedRole}`);
                  }}
                  activeOpacity={0.85}
                >
                  <Ionicons name="arrow-forward-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.errorPrimaryBtnText}>
                    Go to {errorModalConfig.suggestedRole.toUpperCase()} Portal
                  </Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                style={styles.errorSecondaryBtn}
                onPress={() => setErrorModalVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.errorSecondaryBtnText}>
                  {errorModalConfig.type === "ROLE_MISMATCH" ? "Try Another Account" : "Close & Try Again"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={loading || googleLoading} transparent animationType="fade">
        <LoadingIndicator
          message={googleLoading ? "Signing in with Google..." : `Signing into ${theme.title}...`}
          color={theme.color}
          fullScreen
          variant="all"
        />
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingVertical: 24,
    justifyContent: "center",
    alignSelf: "center",
    maxWidth: 440,
    width: "100%",
  },
  topNav: {
    width: "100%",
    marginBottom: 16,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ccfbf1",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  backButtonText: {
    fontWeight: "600",
    fontSize: 13,
    marginLeft: 6,
  },
  brandHeader: {
    alignItems: "center",
    marginBottom: 20,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0f172a",
  },
  brandSubtitle: {
    fontSize: 13,
    color: "#64748b",
    marginTop: 2,
  },
  card: {
    width: "100%",
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 24,
    shadowColor: "#64748b",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0f172a",
    textAlign: "center",
  },
  cardSubtitle: {
    fontSize: 13,
    color: "#64748b",
    textAlign: "center",
    marginTop: 4,
  },
  inputGroup: {
    marginBottom: 0,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  toggleRow: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderRadius: 10,
    padding: 4,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 8,
  },
  toggleBtnActive: {
    backgroundColor: "#ffffff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#64748b",
    marginLeft: 6,
  },
  toggleTextActive: {
    fontWeight: "600",
  },
  emailVerificationBox: {
    width: "100%",
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    padding: 14,
    marginBottom: 16,
  },
  emailVerificationHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  emailVerificationTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
  },
  emailVerificationSubtitle: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 18,
    marginBottom: 12,
  },
  resendBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 40,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  resendBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  forgotRow: {
    alignItems: "flex-end",
    marginBottom: 16,
  },
  forgotText: {
    fontSize: 13,
    fontWeight: "600",
  },
  loginBtnWrapper: {
    width: "100%",
    borderRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 20,
  },
  gradientLoginBtn: {
    width: "100%",
    height: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  loginBtnInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600",
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#e2e8f0",
  },
  dividerText: {
    color: "#94a3b8",
    fontSize: 12,
    fontWeight: "600",
    paddingHorizontal: 12,
  },
  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
    marginBottom: 20,
  },
  googleG: {
    fontSize: 18,
    fontWeight: "800",
    color: "#4285F4",
    marginRight: 10,
  },
  googleButtonText: {
    color: "#334155",
    fontSize: 14,
    fontWeight: "600",
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  footerText: {
    color: "#64748b",
    fontSize: 13,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: "700",
  },
  trustFooter: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
  },
  trustFooterText: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: "500",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 24,
    width: Dimensions.get("window").width - 40,
    maxWidth: 400,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.9)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
  },
  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalCloseIconBtn: {
    padding: 4,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 13,
    color: "#475569",
    marginBottom: 20,
    lineHeight: 18,
  },
  modalButtonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 16,
    width: "100%",
  },
  modalCancelButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    marginRight: 8,
  },
  modalCancelText: {
    color: "#475569",
    fontSize: 14,
    fontWeight: "700",
  },
  modalSubmitButton: {
    flex: 1,
    marginLeft: 8,
  },
  errorModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  errorModalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
    borderWidth: 1,
    borderColor: "#F1F5F9",
  },
  errorModalIconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  errorModalTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 8,
    textAlign: "center",
  },
  errorModalMessage: {
    fontSize: 14,
    color: "#475569",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  errorModalButtonColumn: {
    width: "100%",
    gap: 10,
  },
  errorPrimaryBtn: {
    flexDirection: "row",
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  errorPrimaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  errorSecondaryBtn: {
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
  },
  errorSecondaryBtnText: {
    color: "#475569",
    fontSize: 14,
    fontWeight: "600",
  },
});
