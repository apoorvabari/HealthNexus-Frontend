import React, { useState, useEffect } from "react";
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Text,
  StyleSheet,
  ScrollView,
  Image,
  KeyboardAvoidingView,
  Platform,
  View,
  TouchableOpacity,
  Animated,
  Modal,
} from "react-native";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { register } from "../../src/services/UserService";
import CustomInput from "../../src/components/inputs/CustomInput";
import PasswordInput from "../../src/components/inputs/PasswordInput";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";

export default function DoctorRegisterScreen() {
  const router = useRouter();

  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [role] = useState("DOCTOR");
  const [loading, setLoading] = useState(false);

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

  const validateForm = () => {
    let valid = true;
    const newErrors = { firstName: "", middleName: "", lastName: "", email: "", phoneNumber: "", password: "" };

    if (!firstName.trim()) { newErrors.firstName = "First name is required."; valid = false; }
    else if (!/^[A-Za-z]+$/.test(firstName.trim())) { newErrors.firstName = "Only alphabets allowed."; valid = false; }
    else if (firstName.trim().length < 3 || firstName.trim().length > 10) { newErrors.firstName = "3–10 chars required."; valid = false; }

    if (!middleName.trim()) { newErrors.middleName = "Middle name is required."; valid = false; }
    else if (!/^[A-Za-z]+$/.test(middleName.trim())) { newErrors.middleName = "Only alphabets allowed."; valid = false; }
    else if (middleName.trim().length > 10) { newErrors.middleName = "Max 10 chars."; valid = false; }

    if (!lastName.trim()) { newErrors.lastName = "Last name is required."; valid = false; }
    else if (!/^[A-Za-z]+$/.test(lastName.trim())) { newErrors.lastName = "Only alphabets allowed."; valid = false; }
    else if (lastName.trim().length > 10) { newErrors.lastName = "Max 10 chars."; valid = false; }

    if (!email.trim()) { newErrors.email = "Email is required."; valid = false; }
    else if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)) { newErrors.email = "Enter a valid email."; valid = false; }

    if (!phoneNumber.trim()) { newErrors.phoneNumber = "Phone number is required."; valid = false; }
    else if (!/^[0-9]{10}$/.test(phoneNumber.trim())) { newErrors.phoneNumber = "Must be exactly 10 digits."; valid = false; }

    if (!password.trim()) { newErrors.password = "Password is required."; valid = false; }
    else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$%^&+=!]).{4,20}$/.test(password)) {
      newErrors.password = "4-20 chars: uppercase, lowercase, number & symbol."; valid = false;
    }

    setErrors(newErrors);
    return valid;
  };

  const handleRegister = async () => {
    if (loading) return;
    if (!validateForm()) { Toast.show({ type: "error", text1: "Validation Error", text2: "Please correct the form errors." }); return; }

    try {
      setLoading(true);
      await register({ firstName: firstName.trim(), middleName: middleName.trim(), lastName: lastName.trim(), email: email.trim(), phoneNumber: phoneNumber.trim(), password: password.trim(), role });
      Toast.show({ type: "success", text1: "Doctor Account Created", text2: "Account created. Please verify your email, then sign in." });
      setTimeout(() => router.replace("/login?role=doctor"), 1500);
    } catch (error: any) {
      const message = error?.response?.data?.message || error?.message || "Unable to register.";
      if (message.toLowerCase().includes("email") && message.toLowerCase().includes("exist")) {
        setErrors((prev) => ({ ...prev, email: "Email already exists." }));
      }
      Toast.show({ type: "error", text1: "Registration Failed", text2: message });
    } finally { setLoading(false); }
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

              <TouchableOpacity style={styles.backButton} onPress={() => router.replace("/login?role=doctor")} activeOpacity={0.75}>
                <Ionicons name="arrow-back" size={16} color="#0F172A" />
                <Text style={styles.backText}>Back to Login</Text>
              </TouchableOpacity>

              <View style={styles.header}>
                <Text style={styles.title}>Doctor Registration</Text>
                <Text style={styles.subtitle}>Enter your professional details</Text>
              </View>
            </Animated.View>

            <Animated.View style={{ opacity: formFade, transform: [{ translateY: formSlide }], width: "100%", alignItems: "center" }}>
              <View style={styles.card}>
                <Text style={styles.sectionHeader}>Professional Details</Text>
                <CustomInput label="First Name *" placeholder="Enter First Name" value={firstName} onChangeText={(t) => { setFirstName(t); setErrors({ ...errors, firstName: "" }); }} error={errors.firstName} darkTheme={true} />
                <CustomInput label="Middle Name *" placeholder="Enter Middle Name" value={middleName} onChangeText={(t) => { setMiddleName(t); setErrors({ ...errors, middleName: "" }); }} error={errors.middleName} darkTheme={true} />
                <CustomInput label="Last Name *" placeholder="Enter Last Name" value={lastName} onChangeText={(t) => { setLastName(t); setErrors({ ...errors, lastName: "" }); }} error={errors.lastName} darkTheme={true} />
                
                <Text style={[styles.sectionHeader, { marginTop: 16 }]}>Account Credentials</Text>
                <CustomInput label="Email *" placeholder="Enter Email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={(t) => { setEmail(t); setErrors({ ...errors, email: "" }); }} error={errors.email} darkTheme={true} />
                <CustomInput label="Phone Number *" placeholder="Enter 10-digit Number" keyboardType="phone-pad" maxLength={10} value={phoneNumber} onChangeText={(t) => { setPhoneNumber(t); setErrors({ ...errors, phoneNumber: "" }); }} error={errors.phoneNumber} darkTheme={true} />
                <PasswordInput label="Password *" placeholder="Min 4 chars with Uppercase, Number & Symbol" value={password} onChangeText={(t) => { setPassword(t); setErrors({ ...errors, password: "" }); }} error={errors.password} darkTheme={true} />

                <TouchableOpacity onPress={handleRegister} activeOpacity={0.8} style={styles.registerBtnWrapper}>
                  <LinearGradient colors={["#1D4ED8", "#3B82F6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gradientBtn}>
                    <Text style={styles.registerBtnText}>{loading ? "Registering..." : "Create Doctor Account"}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              <TouchableOpacity onPress={() => router.replace("/login?role=doctor")} style={styles.loginLinkContainer} activeOpacity={0.8}>
                <Text style={styles.loginLinkText}>Already registered? <Text style={styles.loginLinkBold}>Sign In</Text></Text>
              </TouchableOpacity>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {loading && (
        <Modal transparent visible={loading} animationType="fade">
          <LoadingIndicator
            message="Creating Doctor Profile..."
            color="#1D4ED8"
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
  card: { width: "100%", backgroundColor: "rgba(255, 255, 255, 0.35)", borderRadius: 24, padding: 24, borderWidth: 1.5, borderColor: "rgba(29, 78, 216, 0.5)", shadowColor: "#1D4ED8", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.15, shadowRadius: 20, elevation: 8, marginBottom: 24 },
  sectionHeader: { fontSize: 15, fontWeight: "800", color: "#1D4ED8", marginBottom: 16, textTransform: "uppercase", letterSpacing: 0.5 },
  registerBtnWrapper: { width: "100%", borderRadius: 16, shadowColor: "#1D4ED8", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8, marginTop: 16 },
  gradientBtn: { width: "100%", height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  registerBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  loginLinkContainer: { alignItems: "center", paddingVertical: 12 },
  loginLinkText: { fontSize: 15, color: "#64748B" },
  loginLinkBold: { fontWeight: "800", color: "#1D4ED8" },
});
