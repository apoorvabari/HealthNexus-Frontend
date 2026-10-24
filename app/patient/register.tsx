import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Modal,
} from "react-native";
import Toast from "react-native-toast-message";

import CustomInput from "../../src/components/inputs/CustomInput";
import MathCaptcha, { MathCaptchaRef } from "../../src/components/inputs/MathCaptcha";
import PasswordInput from "../../src/components/inputs/PasswordInput";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";
import { register } from "../../src/services/UserService";

export default function PatientRegisterScreen() {
  const router = useRouter();

  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [role] = useState("PATIENT");
  const [loading, setLoading] = useState(false);

  const [captchaInput, setCaptchaInput] = useState("");
  const [captchaError, setCaptchaError] = useState("");
  const [captchaChallengeId, setCaptchaChallengeId] = useState("");
  const captchaRef = React.useRef<MathCaptchaRef>(null);

  const [errors, setErrors] = useState({ firstName: "", middleName: "", lastName: "", email: "", phoneNumber: "", password: "" });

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
        Animated.timing(logoFade, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(logoSlide, { toValue: 0, duration: 800, useNativeDriver: true })
      ]),
      Animated.parallel([
        Animated.timing(formFade, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(formSlide, { toValue: 0, duration: 800, useNativeDriver: true })
      ])
    ]).start();

    // Background floating effects
    Animated.loop(
      Animated.sequence([
        Animated.timing(bgTranslateX, { toValue: -15, duration: 15000, useNativeDriver: true }),
        Animated.timing(bgTranslateX, { toValue: 15, duration: 15000, useNativeDriver: true }),
        Animated.timing(bgTranslateX, { toValue: 0, duration: 15000, useNativeDriver: true }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(bgScale, { toValue: 1.15, duration: 10000, useNativeDriver: true }),
        Animated.timing(bgScale, { toValue: 1.1, duration: 10000, useNativeDriver: true }),
      ])
    ).start();
  }, [logoFade, logoSlide, formFade, formSlide, bgScale, bgTranslateX]);

  const handleRegister = async () => {
    let valid = true;
    const errs = { firstName: "", middleName: "", lastName: "", email: "", phoneNumber: "", password: "" };

    if (!firstName.trim()) {
      errs.firstName = "First Name is required.";
      valid = false;
    } else if (!/^[A-Za-z]+$/.test(firstName.trim())) {
      errs.firstName = "Only alphabets are allowed.";
      valid = false;
    } else if (
      firstName.trim().length < 3 ||
      firstName.trim().length > 10
    ) {
      errs.firstName = "First Name must be 3–10 characters.";
      valid = false;
    }

    /*
     * Middle name is optional in backend.
     */
    if (
      middleName.trim() &&
      (
        !/^[A-Za-z]+$/.test(middleName.trim()) ||
        middleName.trim().length > 10
      )
    ) {
      errs.middleName =
        "Middle Name must contain only alphabets and be up to 10 characters.";
      valid = false;
    }

    if (!lastName.trim()) {
      errs.lastName = "Last Name is required.";
      valid = false;
    } else if (!/^[A-Za-z]+$/.test(lastName.trim())) {
      errs.lastName = "Only alphabets are allowed.";
      valid = false;
    } else if (lastName.trim().length > 10) {
      errs.lastName = "Last Name cannot exceed 10 characters.";
      valid = false;
    }
    if (!email.trim()) { errs.email = "Email is required."; valid = false; }
    else if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email.trim())) { errs.email = "Enter a valid email address."; valid = false; }
    if (!phoneNumber.trim()) { errs.phoneNumber = "Phone Number is required."; valid = false; }
    else if (!/^\d{10}$/.test(phoneNumber.trim())) { errs.phoneNumber = "Phone Number must be exactly 10 digits."; valid = false; }
    if (!password.trim()) { errs.password = "Password is required."; valid = false; }
    else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$%^&+=!]).{4,20}$/.test(password)) {
      errs.password = "Min 4 chars with Uppercase, Lowercase, Number & Symbol."; valid = false;
    }

    if (!(captchaRef.current?.getChallengeId() || captchaChallengeId)) {
      setCaptchaError("CAPTCHA not loaded. Tap 'New Problem' to retry.");
      valid = false;
    } else if (!captchaInput.trim()) {
      setCaptchaError("Please solve the CAPTCHA.");
      valid = false;
    }

    setErrors(errs);
    if (!valid) {
      Toast.show({ type: "error", text1: "Validation Failure", text2: "Please correct highlighted errors." });
      return;
    }

    try {
      setLoading(true);
      const challengeId = captchaRef.current?.getChallengeId() || captchaChallengeId;
      await register({
        firstName: firstName.trim(),
        middleName: middleName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        password,
        role: "PATIENT",
        captchaChallengeId: challengeId,
        captchaAnswer: captchaInput.trim(),
      });
      Toast.show({ type: "success", text1: "Registration Successful", text2: "Account created successfully. You can now sign in." });
      setTimeout(() => router.replace("/login?role=patient"), 1500);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Registration failed. Try again.";
      setCaptchaError(msg.includes("captcha") || msg.includes("Captcha") ? msg : captchaError);
      Toast.show({ type: "error", text1: "Registration Failed", text2: msg });
      captchaRef.current?.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.gradientContainer}>
        {/* Animated Background */}
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: bgScale }, { translateX: bgTranslateX }], opacity: 0.8 }]}>
          <Image source={require("../../src/assets/images/network-bg.jpg")} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
        </Animated.View>
        <LinearGradient colors={["rgba(248, 250, 252, 0.4)", "rgba(226, 232, 240, 0.6)", "rgba(248, 250, 252, 0.4)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />

        <KeyboardAvoidingView style={styles.keyboardAvoidingView} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

            <Animated.View style={{ opacity: logoFade, transform: [{ translateY: logoSlide }] }}>
              {/* Logo */}
              <View style={styles.logoRow}>
                <Ionicons name="pulse" size={28} color="#475569" style={{ marginRight: 8 }} />
                <View>
                  <Text style={styles.logoTitle}>Health<Text style={styles.logoTitleAccent}>Nexus</Text></Text>
                  <Text style={styles.logoSubtitle}>Your Health. Our Priority.</Text>
                </View>
              </View>

              <TouchableOpacity style={styles.backButton} onPress={() => router.replace("/login?role=patient")} activeOpacity={0.75}>
                <Ionicons name="arrow-back" size={16} color="#0F172A" />
                <Text style={styles.backText}>Back to Login</Text>
              </TouchableOpacity>

              <View style={styles.header}>
                <Text style={styles.title}>Patient Registration</Text>
                <Text style={styles.subtitle}>Create your personal medical account</Text>
              </View>
            </Animated.View>

            <Animated.View style={{ opacity: formFade, transform: [{ translateY: formSlide }], width: "100%", alignItems: "center" }}>
              <View style={styles.card}>
                <Text style={styles.sectionHeader}>Personal Details</Text>
                <CustomInput label="First Name *" placeholder="Enter First Name" value={firstName} onChangeText={(t) => { setFirstName(t); setErrors({ ...errors, firstName: "" }); }} error={errors.firstName} darkTheme={true} />
                <CustomInput label="Middle Name" placeholder="Enter Middle Name" value={middleName} onChangeText={(t) => { setMiddleName(t); setErrors({ ...errors, middleName: "" }); }} error={errors.middleName} darkTheme={true} />
                <CustomInput label="Last Name *" placeholder="Enter Last Name" value={lastName} onChangeText={(t) => { setLastName(t); setErrors({ ...errors, lastName: "" }); }} error={errors.lastName} darkTheme={true} />

                <Text style={[styles.sectionHeader, { marginTop: 16 }]}>Account Credentials</Text>
                <CustomInput label="Email *" placeholder="Enter Email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={(t) => { setEmail(t); setErrors({ ...errors, email: "" }); }} error={errors.email} darkTheme={true} />
                <CustomInput label="Phone Number *" placeholder="Enter 10-digit Number" keyboardType="phone-pad" maxLength={10} value={phoneNumber} onChangeText={(t) => { setPhoneNumber(t); setErrors({ ...errors, phoneNumber: "" }); }} error={errors.phoneNumber} darkTheme={true} />
                <PasswordInput label="Password *" placeholder="Min 4 chars with Uppercase, Number & Symbol" value={password} onChangeText={(t) => { setPassword(t); setErrors({ ...errors, password: "" }); }} error={errors.password} darkTheme={true} />

                <MathCaptcha
                  ref={captchaRef}
                  value={captchaInput}
                  onChangeText={(text) => {
                    setCaptchaInput(text);
                    setCaptchaError("");
                  }}
                  onCaptchaChange={(challengeId) => {
                    setCaptchaChallengeId(challengeId);
                  }}
                  error={captchaError}
                  darkTheme={true}
                />

                <TouchableOpacity onPress={handleRegister} activeOpacity={0.8} style={styles.registerBtnWrapper}>
                  <LinearGradient colors={["#0F766E", "#14B8A6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gradientBtn}>
                    <Text style={styles.registerBtnText}>{loading ? "Registering..." : "Create Patient Account"}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              <TouchableOpacity onPress={() => router.replace("/login?role=patient")} style={styles.loginLinkContainer} activeOpacity={0.8}>
                <Text style={styles.loginLinkText}>Already have an account? <Text style={styles.loginLinkBold}>Sign In</Text></Text>
              </TouchableOpacity>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {loading && (
        <Modal transparent visible={loading} animationType="fade">
          <LoadingIndicator
            message="Creating Patient Account..."
            color="#0F766E"
            fullScreen={true}
            variant="all"
          />
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  gradientContainer: { flex: 1 },
  keyboardAvoidingView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 22, paddingVertical: 24, alignSelf: "center", width: "100%", maxWidth: 520, justifyContent: "center" },
  logoRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 40 },
  logoTitle: { fontSize: 22, fontWeight: "800", color: "#0B1F44" },
  logoTitleAccent: { color: "#08B6A5" },
  logoSubtitle: { fontSize: 12, color: "#475569", fontWeight: "500" },
  backButton: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 24, alignSelf: "flex-start", backgroundColor: "rgba(255, 255, 255, 0.4)", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: "rgba(255, 255, 255, 0.6)", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4 },
  backText: { fontSize: 13, fontWeight: "600", color: "#0F172A" },
  header: { marginBottom: 24, alignItems: "center" },
  title: { fontSize: 32, fontWeight: "800", color: "#0B1F44", textAlign: "center", letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: "#475569", marginTop: 6, textAlign: "center", lineHeight: 20 },
  card: { width: "100%", backgroundColor: "rgba(255, 255, 255, 0.35)", borderRadius: 24, padding: 24, borderWidth: 1.5, borderColor: "rgba(15, 118, 110, 0.5)", shadowColor: "#0F766E", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.15, shadowRadius: 20, elevation: 8, marginBottom: 24 },
  sectionHeader: { fontSize: 15, fontWeight: "800", color: "#0F766E", marginBottom: 16, textTransform: "uppercase", letterSpacing: 0.5 },
  registerBtnWrapper: { width: "100%", borderRadius: 16, shadowColor: "#0F766E", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8, marginTop: 16 },
  gradientBtn: { width: "100%", height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  registerBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  loginLinkContainer: { alignItems: "center", paddingVertical: 12 },
  loginLinkText: { fontSize: 15, color: "#64748B" },
  loginLinkBold: { fontWeight: "800", color: "#0F766E" },
});