import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Modal,
} from "react-native";
import Toast from "react-native-toast-message";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";
import MathCaptcha from "../../src/components/inputs/MathCaptcha";
import { login, resendVerification } from "../../src/services/UserService";
import { saveSession } from "../../src/storage/AuthStorage";
import { processPostLogin, signInWithGoogle } from "../../src/services/AuthUtils";

export default function ReceptionistLoginScreen() {
  const router = useRouter();
  const [verificationMode, setVerificationMode] = useState<"captcha" | "email">("captcha");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaChallengeId, setCaptchaChallengeId] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isCaptchaValid, setIsCaptchaValid] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleResendVerification = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      Alert.alert("Error", "Please enter your email address first.");
      return;
    }
    try {
      await resendVerification(trimmedEmail);
      Alert.alert("Success", "Verification email resent successfully.");
    } catch (error: any) {
      Alert.alert("Error", error?.response?.data?.message || error?.message || "Failed to resend verification email.");
    }
  };

  const handleSignIn = async () => {
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();

    if (!trimmedEmail || !trimmedPassword) {
      Alert.alert("Error", "Please enter both email and password.");
      return;
    }

    if (verificationMode === "captcha" && !isCaptchaValid) {
      Alert.alert("Security Error", "Please solve the Math Captcha correctly before signing in.");
      return;
    }

    try {
      setLoading(true);
      const payload: any = {
        email: trimmedEmail,
        password: trimmedPassword,
      };

      if (verificationMode === "captcha") {
        payload.captchaChallengeId = captchaChallengeId;
        payload.captchaAnswer = captchaAnswer.trim();
      }

      const response = await login(payload);

      await processPostLogin({
        response,
        currentRoleKey: "receptionist",
        router,
      });
    } catch (error: any) {
      Alert.alert(
        "Sign In Failed",
        error?.response?.data?.message || error?.message || "Invalid credentials or network error."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading || googleLoading) return;
    try {
      setGoogleLoading(true);
      const response = await signInWithGoogle("receptionist");
      if (response) {
        await processPostLogin({
          response,
          currentRoleKey: "receptionist",
          router,
        });
      }
    } catch (error: any) {
      if (error?.code === "auth/popup-closed-by-user" || error?.code === "auth/cancelled-popup-request") {
        return;
      }
      const message = error?.response?.data?.message || error?.message || "Google Sign-In failed.";
      Alert.alert("Google Sign-In Failed", message);
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          {/* Top Bar with Change Portal on upper left */}
          <View style={styles.topBarRow}>
            <TouchableOpacity
              style={styles.changePortalButton}
              onPress={() => router.replace("/select-portal")}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back" size={16} color="#4a5568" />
              <Text style={styles.changePortalText}>Change Portal</Text>
            </TouchableOpacity>
          </View>

          {/* Header */}
          <View style={styles.headerContainer}>
            <View style={styles.brandContainer}>
              <View style={styles.logoIcon}>
                <Ionicons name="pulse" size={20} color="#0052cc" />
              </View>
              <Text style={styles.brandTitle}>HealthNexus</Text>
            </View>
            <Text style={styles.brandSubtitle}>Your Health. Our Priority.</Text>
          </View>

          {/* Card Container matching design */}
          <View style={styles.card}>
            <View style={styles.portalHeaderRow}>
              <View style={styles.portalIconBox}>
                <Ionicons name="desktop-outline" size={20} color="#6b46c1" />
              </View>
              <Text style={styles.portalTitle}>Receptionist Sign In</Text>
            </View>
            <Text style={styles.portalDescription}>
              Manage front desk registration & schedule appointments
            </Text>

            {/* Email Field */}
            <Text style={styles.inputLabel}>Email Address *</Text>
            <View style={styles.inputWithIconContainer}>
              <Ionicons name="mail-outline" size={18} color="#94A3B8" style={styles.leftInputIcon} />
              <TextInput
                style={styles.inputWithIcon}
                placeholder="Enter your registered email"
                placeholderTextColor="#A0AEC0"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            {/* Password Field */}
            <Text style={styles.inputLabel}>Password *</Text>
            <View style={styles.inputWithIconContainer}>
              <Ionicons name="lock-closed-outline" size={18} color="#94A3B8" style={styles.leftInputIcon} />
              <TextInput
                style={styles.inputWithIcon}
                placeholder="Enter your password"
                placeholderTextColor="#A0AEC0"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity style={styles.showBtnRow} onPress={() => setShowPassword(!showPassword)}>
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={16}
                  color="#64748B"
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.showText}>{showPassword ? "Hide" : "Show"}</Text>
              </TouchableOpacity>
            </View>

            {/* Verification Option Selection */}
            <View style={styles.verificationHeaderRow}>
              <Ionicons name="shield-checkmark" size={18} color="#2563EB" style={{ marginRight: 6 }} />
              <Text style={styles.verificationOptionTitle}>
                Verification Option <Text style={{ color: "#E53E3E" }}>*</Text>
              </Text>
            </View>
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[styles.tab, verificationMode === "captcha" ? styles.activeTabCaptcha : styles.inactiveTab]}
                onPress={() => setVerificationMode("captcha")}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="shield-checkmark"
                  size={18}
                  color={verificationMode === "captcha" ? "#8B5CF6" : "#64748B"}
                />
                <Text style={[styles.tabText, verificationMode === "captcha" && styles.activeTabTextCaptcha]}>
                  Verify via Captcha
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tab, verificationMode === "email" ? styles.activeTabEmail : styles.inactiveTab]}
                onPress={() => setVerificationMode("email")}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color="#8B5CF6"
                />
                <Text style={[styles.tabText, { color: "#8B5CF6" }, verificationMode === "email" && styles.activeTabTextEmail]}>
                  Verify via Email
                </Text>
              </TouchableOpacity>
            </View>

            {/* Verification Content Section */}
            {verificationMode === "captcha" ? (
              <View style={styles.captchaSection}>
                <MathCaptcha
                  value={captchaAnswer}
                  onChangeText={setCaptchaAnswer}
                  onCaptchaChange={(cid) => setCaptchaChallengeId(cid)}
                  onVerify={(isValid) => setIsCaptchaValid(isValid)}
                  darkTheme={false}
                />
              </View>
            ) : (
              <View style={styles.emailVerifySection}>
                <TouchableOpacity style={styles.secondaryButton} onPress={handleResendVerification}>
                  <Ionicons name="send-outline" size={16} color="#0284C7" style={{ marginRight: 6 }} />
                  <Text style={styles.secondaryButtonText}>Resend Verification Email</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Primary Sign In Button */}
            <TouchableOpacity style={styles.primaryButton} onPress={handleSignIn} disabled={loading} activeOpacity={0.85}>
              <Ionicons name="log-in-outline" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.primaryButtonText}>{loading ? "Signing In..." : "Sign In to Reception Desk"}</Text>
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />
            </TouchableOpacity>

            {/* Register Link & Forgot Password */}
            <View style={styles.linkRow}>
              <TouchableOpacity onPress={() => router.push("/reset-password")}>
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ flexDirection: "row", alignItems: "center" }} onPress={() => router.push("/receptionist/register")}>
                <Text style={styles.registerPrompt}>New Receptionist? </Text>
                <Text style={styles.registerLink}>Register Here</Text>
                <Ionicons name="arrow-forward" size={14} color="#6D28D9" style={{ marginLeft: 2 }} />
              </TouchableOpacity>
            </View>

            {/* Divider OR */}
            <View style={styles.dividerContainer}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity style={styles.googleButton} onPress={handleGoogleSignIn} disabled={googleLoading || loading} activeOpacity={0.85}>
              <Ionicons name="logo-google" size={18} color="#EA4335" style={{ marginRight: 10 }} />
              <Text style={styles.googleButtonText}>{googleLoading ? "Connecting..." : "Continue with Google"}</Text>
            </TouchableOpacity>
          </View>

          {/* Trust Badges Footer */}
          <View style={styles.trustBadgesRow}>
            <View style={styles.trustBadgeItem}>
              <Ionicons name="shield-checkmark-outline" size={18} color="#0D9488" />
              <Text style={styles.trustBadgeTitle}>Secure</Text>
              <Text style={styles.trustBadgeSub}>Your data is protected</Text>
            </View>
            <View style={styles.trustDivider} />
            <View style={styles.trustBadgeItem}>
              <Ionicons name="people-outline" size={18} color="#0D9488" />
              <Text style={styles.trustBadgeTitle}>Reliable</Text>
              <Text style={styles.trustBadgeSub}>Trusted by care teams</Text>
            </View>
            <View style={styles.trustDivider} />
            <View style={styles.trustBadgeItem}>
              <Ionicons name="heart-outline" size={18} color="#0D9488" />
              <Text style={styles.trustBadgeTitle}>Healthier Tomorrow</Text>
              <Text style={styles.trustBadgeSub}>Together we make a difference</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={loading || googleLoading} transparent animationType="fade">
        <LoadingIndicator
          message={googleLoading ? "Connecting with Google..." : "Signing in to Reception Desk..."}
          color="#D97706"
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
    backgroundColor: "#f0f4f8",
  },
  scrollContainer: {
    padding: 20,
    flexGrow: 1,
    justifyContent: "center",
  },
  topBarRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    marginBottom: 12,
  },
  headerContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  brandContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  logoIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#ebf8ff",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#1a202c",
  },
  brandSubtitle: {
    fontSize: 12,
    color: "#718096",
    marginTop: 2,
    marginBottom: 16,
  },
  changePortalButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#edf2f7",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  changePortalText: {
    fontSize: 13,
    color: "#4a5568",
    fontWeight: "600",
    marginLeft: 6,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  portalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  portalIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#f3e8ff",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  portalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1a202c",
  },
  portalDescription: {
    fontSize: 13,
    color: "#718096",
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#4a5568",
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  inputWithIconContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  leftInputIcon: {
    marginRight: 8,
  },
  inputWithIcon: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: "#e1e3e7ff",
  },
  showBtnRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 8,
  },
  showText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
  verificationHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    marginTop: 4,
  },
  verificationOptionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#eaedf2ff",
  },
  tabContainer: {
    flexDirection: "row",
    marginBottom: 16,
    gap: 12,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    gap: 8,
  },
  activeTabCaptcha: {
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#8B5CF6",
  },
  activeTabEmail: {
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#8B5CF6",
  },
  inactiveTab: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  tabText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
  activeTabTextCaptcha: {
    color: "#8B5CF6",
    fontWeight: "800",
  },
  activeTabTextEmail: {
    color: "#8B5CF6",
    fontWeight: "800",
  },
  captchaSection: {
    marginBottom: 16,
  },
  emailVerifySection: {
    marginBottom: 16,
  },
  secondaryButton: {
    flexDirection: "row",
    backgroundColor: "#F0F9FF",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  secondaryButtonText: {
    color: "#0284C7",
    fontSize: 14,
    fontWeight: "600",
  },
  linkRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  forgotText: {
    fontSize: 13,
    color: "#6D28D9",
    fontWeight: "600",
  },
  primaryButton: {
    flexDirection: "row",
    backgroundColor: "#6D28D9",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: "#6D28D9",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  registerPrompt: {
    fontSize: 13,
    color: "#64748B",
  },
  registerLink: {
    fontSize: 13,
    color: "#6D28D9",
    fontWeight: "700",
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E2E8F0",
  },
  dividerText: {
    fontSize: 12,
    color: "#94A3B8",
    paddingHorizontal: 10,
    fontWeight: "600",
  },
  googleButton: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  googleButtonText: {
    color: "#eceff3ff",
    fontSize: 15,
    fontWeight: "600",
  },
  trustBadgesRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  trustBadgeItem: {
    alignItems: "center",
    flex: 1,
  },
  trustBadgeTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#eceff3ff",
    marginTop: 4,
  },
  trustBadgeSub: {
    fontSize: 10,
    color: "#64748B",
    textAlign: "center",
    marginTop: 2,
  },
  trustDivider: {
    width: 1,
    height: 28,
    backgroundColor: "#CBD5E1",
  },
});
