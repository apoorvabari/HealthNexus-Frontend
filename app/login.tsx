import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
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

import CustomInput from "../src/components/inputs/CustomInput";
import PasswordInput from "../src/components/inputs/PasswordInput";
import PrimaryButton from "../src/components/buttons/PrimaryButton";
import MathCaptcha, { MathCaptchaRef } from "../src/components/inputs/MathCaptcha";
import { login, requestPasswordReset, resendVerification } from "../src/services/UserService";
import { saveSession } from "../src/storage/AuthStorage";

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
  const isUltraCompact = windowHeight < 670;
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
  const [errors, setErrors] = useState({ email: "", password: "", captcha: "" });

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

  const roleKey = (queryRole || "").toLowerCase().trim();

  // Animations
  const [logoFade] = useState(() => new Animated.Value(1));
  const [logoSlide] = useState(() => new Animated.Value(-20));
  const [formFade] = useState(() => new Animated.Value(1));
  const [formSlide] = useState(() => new Animated.Value(30));
  const [bgScale] = useState(() => new Animated.Value(1.1));
  const [bgTranslateX] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.stagger(150, [
      Animated.parallel([
        Animated.timing(logoFade, { toValue: 1, duration: 800, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(logoSlide, { toValue: 0, duration: 800, useNativeDriver: Platform.OS !== "web" })
      ]),
      Animated.parallel([
        Animated.timing(formFade, { toValue: 1, duration: 800, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(formSlide, { toValue: 0, duration: 800, useNativeDriver: Platform.OS !== "web" })
      ])
    ]).start();

    // Background floating effects
    Animated.loop(
      Animated.sequence([
        Animated.timing(bgTranslateX, { toValue: -15, duration: 15000, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(bgTranslateX, { toValue: 15, duration: 15000, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(bgTranslateX, { toValue: 0, duration: 15000, useNativeDriver: Platform.OS !== "web" }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(bgScale, { toValue: 1.15, duration: 10000, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(bgScale, { toValue: 1.1, duration: 10000, useNativeDriver: Platform.OS !== "web" }),
      ])
    ).start();
  }, [logoFade, logoSlide, formFade, formSlide, bgScale, bgTranslateX]);

  let theme: ThemeConfig = {
    color: "#0F766E",
    gradientColors: ["#0F766E", "#14B8A6"],
    title: "HealthNexus Sign In",
    subtitle: "Enter your credentials to access your workspace",
    loginButtonTitle: "Sign In",
    signupText: "Need an account? Register Here",
    signupRoute: "/select-portal",
    borderColor: "rgba(15, 118, 110, 0.5)",
    glowColor: "rgba(15, 118, 110, 0.2)",
  };

  if (roleKey === "patient") {
    theme = {
      color: "#0F766E",
      gradientColors: ["#0F766E", "#14B8A6"],
      title: "Patient Sign In",
      subtitle: "Access your medical history, doctors & appointments",
      loginButtonTitle: "Sign In to Patient Portal",
      signupText: "New Patient? Register Here",
      signupRoute: "/patient/register",
      borderColor: "rgba(15, 118, 110, 0.5)",
      glowColor: "rgba(15, 118, 110, 0.3)",
    };
  } else if (roleKey === "doctor") {
    theme = {
      color: "#1D4ED8",
      gradientColors: ["#1D4ED8", "#3B82F6"],
      title: "Doctor Sign In",
      subtitle: "Manage daily schedules, view patient records & write prescriptions",
      loginButtonTitle: "Sign In to Doctor Console",
      signupText: "New Doctor? Register Here",
      signupRoute: "/doctor/register",
      borderColor: "rgba(29, 78, 216, 0.5)",
      glowColor: "rgba(29, 78, 216, 0.3)",
    };
  } else if (roleKey === "receptionist") {
    theme = {
      color: "#6D28D9",
      gradientColors: ["#6D28D9", "#8B5CF6"],
      title: "Receptionist Sign In",
      subtitle: "Manage front desk registration & schedule appointments",
      loginButtonTitle: "Sign In to Reception Desk",
      signupText: "New Receptionist? Register Here",
      signupRoute: "/receptionist/register",
      borderColor: "rgba(109, 40, 217, 0.5)",
      glowColor: "rgba(109, 40, 217, 0.3)",
    };
  } else if (roleKey === "admin") {
    theme = {
      color: "#1D4ED8",
      gradientColors: ["#0284C7", "#14B8A6"],
      title: "Admin Sign In",
      subtitle: "System configuration & infrastructure management",
      loginButtonTitle: "Sign In to Admin Console",
      signupText: "",
      signupRoute: "",
      borderColor: "rgba(29, 78, 216, 0.5)",
      glowColor: "rgba(29, 78, 216, 0.2)",
    };
  }

  // Role-specific icon for login header
  const getRoleIcon = (): { name: keyof typeof Ionicons.glyphMap; color: string; bgColor: string } => {
    switch (roleKey) {
      case "admin": return { name: "shield-checkmark", color: "#1D4ED8", bgColor: "#DBEAFE" };
      case "doctor": return { name: "medkit", color: "#1D4ED8", bgColor: "#DBEAFE" };
      case "receptionist": return { name: "desktop", color: "#6D28D9", bgColor: "#EDE9FE" };
      case "patient": return { name: "heart", color: "#0F766E", bgColor: "#CCFBF1" };
      default: return { name: "log-in", color: "#475569", bgColor: "#F1F5F9" };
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

    // Strict Coupling for Captcha Verification Mode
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

      const responseRole = (response.role || "").toUpperCase().replace("ROLE_", "");

      if (roleKey && responseRole !== roleKey.toUpperCase()) {
        const portalNames: Record<string, string> = {
          PATIENT: "Patient Portal",
          DOCTOR: "Doctor Console",
          RECEPTIONIST: "Receptionist Desk",
          ADMIN: "Admin Portal",
        };
        const actualPortal = portalNames[responseRole] || `${responseRole.toLowerCase()} portal`;
        const currentPortal = portalNames[roleKey.toUpperCase()] || `${roleKey} portal`;

        setErrorModalConfig({
          title: "Wrong Portal Access",
          message: `This account is registered as a ${responseRole} and cannot log into the ${currentPortal}. Please switch to the ${actualPortal}.`,
          type: "ROLE_MISMATCH",
          suggestedRole: responseRole.toLowerCase(),
        });
        setErrorModalVisible(true);

        Toast.show({
          type: "error",
          text1: "Invalid Portal",
          text2: `You belong to the ${responseRole.toLowerCase()} portal.`,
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
        text1: "Login Successful",
        text2: response.message || `Welcome to your workspace!`,
      });

      setTimeout(() => {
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
      }, 1000);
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
      } else if (message.toLowerCase().includes("invalid")) {
        errorTitle = "Incorrect Credentials";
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
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.gradientContainer}>
        {/* Animated Background Stars/Network */}
        <Animated.View style={[StyleSheet.absoluteFill, { 
          transform: [{ scale: bgScale }, { translateX: bgTranslateX }],
          opacity: 0.8
        }]}>
          <Image 
            source={require("../src/assets/images/network-bg.jpg")}
            style={{ width: "100%", height: "100%" }}
            resizeMode="cover"
          />
        </Animated.View>
        <LinearGradient
          colors={["rgba(248, 250, 252, 0.4)", "rgba(226, 232, 240, 0.6)", "rgba(248, 250, 252, 0.4)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.fixedViewportContainer}>
            {/* Top Section: Branding & Role Title */}
            <Animated.View style={[styles.topHeaderSection, { opacity: logoFade, transform: [{ translateY: logoSlide }] }]}>
              {/* Logo */}
              <View style={[styles.logoRow, isSmallScreen && { marginBottom: 4 }]}>
                <Ionicons name="pulse" size={isSmallScreen ? 20 : 24} color="#475569" style={{ marginRight: 6 }} />
                <View>
                  <Text style={[styles.logoTitle, isSmallScreen && { fontSize: 18 }]} numberOfLines={1}>
                    Health<Text style={styles.logoTitleAccent}>Nexus</Text>
                  </Text>
                  {!isSmallScreen && <Text style={styles.logoSubtitle} numberOfLines={1}>Your Health. Our Priority.</Text>}
                </View>
              </View>

              <TouchableOpacity
                style={[styles.backButton, isSmallScreen && { paddingVertical: 3, marginBottom: 4 }]}
                onPress={() => router.replace("/select-portal")}
                activeOpacity={0.75}
              >
                <Ionicons name="arrow-back" size={14} color="#0F172A" />
                <Text style={styles.backText}>Change Portal</Text>
              </TouchableOpacity>

              <View style={[styles.header, isSmallScreen && { marginBottom: 2 }]}>
                <View style={styles.titleRow}>
                  <View style={[styles.titleIcon, { backgroundColor: roleIcon.bgColor }, isSmallScreen && { width: 30, height: 30, borderRadius: 15 }]}>
                    <Ionicons name={roleIcon.name} size={isSmallScreen ? 15 : 18} color={roleIcon.color} />
                  </View>
                  <Text style={[styles.title, isSmallScreen && { fontSize: 18 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                    {theme.title}
                  </Text>
                </View>
                {!isSmallScreen && (
                  <Text style={styles.subtitle} numberOfLines={1}>
                    {theme.subtitle}
                  </Text>
                )}
              </View>
            </Animated.View>

            {/* Center Section: Authentication Form Card */}
            <Animated.View style={[styles.mainFormSection, { opacity: formFade, transform: [{ translateY: formSlide }] }]}>
              <View style={[styles.card, { borderColor: theme.borderColor, shadowColor: theme.color }, isSmallScreen && { padding: 10, borderRadius: 14 }]}>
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
                  containerStyle={isSmallScreen ? { marginBottom: 4 } : { marginBottom: 8 }}
                  style={isSmallScreen ? { minHeight: 38, paddingVertical: 4, fontSize: 13 } : null}
                />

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
                  containerStyle={isSmallScreen ? { marginBottom: 4 } : { marginBottom: 8 }}
                  style={isSmallScreen ? { minHeight: 38, paddingVertical: 4, fontSize: 13 } : null}
                />

                {/* Verification Mode Selection Tabs */}
                <View style={[styles.verificationTabContainer, isSmallScreen ? { marginVertical: 2 } : { marginVertical: 4 }]}>
                  <Text style={[styles.verificationTabHeader, isSmallScreen && { marginBottom: 2, fontSize: 10 }]}>Verification Option</Text>
                  <View style={styles.verificationTabRow}>
                    <TouchableOpacity
                      style={[
                        styles.verificationTab,
                        verificationMode === "CAPTCHA" && [styles.verificationTabActive, { borderColor: "#8B5CF6" }],
                        isSmallScreen && { paddingVertical: 5 },
                      ]}
                      onPress={() => {
                        setVerificationMode("CAPTCHA");
                        setErrors({ ...errors, captcha: "" });
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name="calculator-outline"
                        size={14}
                        color={verificationMode === "CAPTCHA" ? "#8B5CF6" : "#64748B"}
                      />
                      <Text
                        style={[
                          styles.verificationTabText,
                          verificationMode === "CAPTCHA" && [styles.verificationTabTextActive, { color: "#8B5CF6" }],
                          isSmallScreen && { fontSize: 11 },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        Verify via Captcha
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.verificationTab,
                        verificationMode === "EMAIL" && [styles.verificationTabActive, { borderColor: "#8B5CF6" }],
                        isSmallScreen && { paddingVertical: 5 },
                      ]}
                      onPress={() => {
                        setVerificationMode("EMAIL");
                        setErrors({ ...errors, captcha: "" });
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name="mail-outline"
                        size={14}
                        color="#8B5CF6"
                      />
                      <Text
                        style={[
                          styles.verificationTabText,
                          { color: "#8B5CF6" },
                          verificationMode === "EMAIL" && [styles.verificationTabTextActive, { color: "#8B5CF6" }],
                          isSmallScreen && { fontSize: 11 },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        Verify via Email
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {verificationMode === "CAPTCHA" ? (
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
                ) : (
                  <View style={[styles.emailVerificationBox, isSmallScreen && { padding: 6, marginVertical: 3 }]}>
                    <View style={styles.emailVerificationHeader}>
                      <Ionicons name="mail-unread-outline" size={15} color="#0EA5E9" style={{ marginRight: 4 }} />
                      <Text style={styles.emailVerificationTitle} numberOfLines={1}>Email Verification</Text>
                    </View>
                    <Text style={styles.emailVerificationSubtitle} numberOfLines={2}>
                      Sign in directly or resend the verification link to your email inbox if required.
                    </Text>
                    <TouchableOpacity
                      style={[styles.resendBtn, { backgroundColor: theme.color }, isSmallScreen && { height: 32 }]}
                      onPress={handleResendEmail}
                      disabled={resendingEmail}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="send-outline" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
                      <Text style={styles.resendBtnText} numberOfLines={1}>
                        {resendingEmail ? "Sending Link..." : "Resend Verification Link"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.forgotPasswordContainer, isSmallScreen && { marginBottom: 4, marginTop: 1 }]}
                  onPress={() => {
                    setResetEmail(email);
                    setShowResetModal(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.forgotPasswordText, { color: theme.color }]} numberOfLines={1}>
                    Forgot Password?
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  onPress={handleLogin} 
                  activeOpacity={0.8} 
                  style={[styles.loginBtnWrapper, { shadowColor: theme.color }]}
                >
                  <LinearGradient
                    colors={theme.gradientColors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.gradientLoginBtn, isSmallScreen && { height: 38 }]}
                  >
                    <View style={styles.loginBtnInner}>
                      <Ionicons name="log-in-outline" size={17} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.loginBtnText} numberOfLines={1}>
                        {loading ? "Signing In..." : theme.loginButtonTitle}
                      </Text>
                      {!loading && <Ionicons name="arrow-forward" size={15} color="#FFFFFF" style={{ marginLeft: 6 }} />}
                    </View>
                  </LinearGradient>
                </TouchableOpacity>

                {/* OR Divider + Google Button (Inside Card) */}
                <View style={[styles.orDivider, isSmallScreen && { marginVertical: 3 }]}>
                  <View style={styles.orLine} />
                  <Text style={styles.orText}>OR</Text>
                  <View style={styles.orLine} />
                </View>

                <TouchableOpacity style={[styles.googleBtn, isSmallScreen && { height: 34, marginBottom: 2 }]} activeOpacity={0.8}>
                  <Text style={[styles.googleG, isSmallScreen && { fontSize: 15 }]}>G</Text>
                  <Text style={[styles.googleBtnText, isSmallScreen && { fontSize: 12 }]} numberOfLines={1}>Continue with Google</Text>
                </TouchableOpacity>

                {/* Registration Link (Inside Card) */}
                {theme.signupRoute && theme.signupText ? (
                  <TouchableOpacity
                    style={[styles.signupContainer, isSmallScreen && { paddingVertical: 2 }]}
                    onPress={() => router.push(theme.signupRoute as any)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.signupText} numberOfLines={1}>
                      {theme.signupText.split("? ")[0]}?{" "}
                      <Text style={[styles.signupBold, { color: theme.color }]}>
                        {theme.signupText.split("? ")[1] || "Register"}
                      </Text>
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </Animated.View>

            {/* Bottom Section: Clean Trust Footer */}
            <View style={styles.bottomFooterSection}>
              <View style={[styles.loginFooter, isSmallScreen && { paddingVertical: 1 }]}>
                <Ionicons name="shield-checkmark" size={isSmallScreen ? 13 : 15} color="#0284C7" style={{ marginRight: 4 }} />
                <Text style={[styles.loginFooterText, isSmallScreen && { fontSize: 10 }]} numberOfLines={1}>
                  Secure  •  Reliable  •  Healthier Tomorrow
                </Text>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>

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
  keyboardAvoidingView: {
    flex: 1,
  },
  fixedViewportContainer: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 10 : 6,
    paddingBottom: 8,
    maxWidth: 480,
    width: "100%",
    alignSelf: "center",
  },
  topHeaderSection: {
    alignItems: "center",
    marginBottom: 4,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  logoTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1E293B",
  },
  logoTitleAccent: {
    color: "#0F8B7B",
  },
  logoSubtitle: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "500",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.6)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#DDE5EC",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
  backText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1E293B",
  },
  header: {
    marginBottom: 4,
    alignItems: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginBottom: 2,
  },
  titleIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1E293B",
    textAlign: "center",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 1,
    textAlign: "center",
    lineHeight: 16,
  },
  mainFormSection: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 4,
  },
  card: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#DDE5EC",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
    marginBottom: 0,
  },
  forgotPasswordContainer: {
    alignSelf: "flex-end",
    marginBottom: 8,
    marginTop: 2,
  },
  forgotPasswordText: {
    fontSize: 12,
    fontWeight: "700",
  },
  loginBtnWrapper: {
    width: "100%",
    borderRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 4,
  },
  gradientLoginBtn: {
    width: "100%",
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  loginBtnInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  loginBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  bottomFooterSection: {
    width: "100%",
    alignItems: "center",
    marginTop: 6,
    marginBottom: 2,
  },
  signupContainer: {
    alignItems: "center",
    paddingVertical: 6,
    marginTop: 4,
  },
  signupText: {
    fontSize: 13,
    color: "#64748B",
  },
  signupBold: {
    fontWeight: "800",
  },
  orDivider: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginTop: 10,
    marginBottom: 10,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#DDE5EC",
  },
  orText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#94A3B8",
    marginHorizontal: 12,
  },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    height: 44,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#DDE5EC",
    marginBottom: 6,
  },
  googleG: {
    fontSize: 18,
    fontWeight: "800",
    color: "#4285F4",
    marginRight: 10,
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  loginFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    marginBottom: 4,
  },
  loginFooterText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.85)", // Glossy frosted effect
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
    backgroundColor: "rgba(255, 255, 255, 0.6)",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.05)",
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
  verificationTabContainer: {
    width: "100%",
    marginVertical: 4,
  },
  verificationTabHeader: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  verificationTabRow: {
    flexDirection: "row",
    gap: 8,
  },
  verificationTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    gap: 6,
  },
  verificationTabActive: {
    backgroundColor: "#FFFFFF",
    borderColor: "#8B5CF6",
  },
  verificationTabText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
    textAlign: "center",
    flexShrink: 1,
  },
  verificationTabTextActive: {
    fontWeight: "800",
    color: "#8B5CF6",
  },
  emailVerificationBox: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    padding: 14,
    marginVertical: 10,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  emailVerificationHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  emailVerificationTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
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
});
