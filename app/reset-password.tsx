import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Toast from "react-native-toast-message";
import CustomInput from "../src/components/inputs/CustomInput";
import PasswordInput from "../src/components/inputs/PasswordInput";
import PrimaryButton from "../src/components/buttons/PrimaryButton";
import { resetPassword, verifyResetToken } from "../src/services/UserService";
import LoadingIndicator from "../src/components/ui/LoadingIndicator";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string; email?: string }>();
  const [email, setEmail] = useState(params.email || "");
  const [token] = useState(params.token || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [isTokenValid, setIsTokenValid] = useState(false);
  const [error, setError] = useState("");

  React.useEffect(() => {
    const checkToken = async () => {
      if (!token) {
        setError("Missing password reset token. Please request a new link.");
        setVerifying(false);
        return;
      }
      try {
        const res = await verifyResetToken(token);
        if (res.valid) {
          setIsTokenValid(true);
        } else {
          setError("This password reset link is invalid or has expired.");
        }
      } catch {
        setError("Unable to verify reset token. Please try again.");
      } finally {
        setVerifying(false);
      }
    };
    void checkToken();
  }, [token]);

  const handleSubmit = async () => {
    setError("");
    if (!email.trim() || !token) {
      setError("This reset link is incomplete. Please request a new link.");
      return;
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$%^&+=!]).{4,20}$/.test(newPassword)) {
      setError("Password must be 4-20 characters with uppercase, lowercase, number and symbol.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      await resetPassword({ email: email.trim(), token, newPassword, confirmPassword });
      Toast.show({ type: "success", text1: "Password Reset", text2: "Your password has been updated." });
      router.replace("/login");
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Unable to reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <LinearGradient colors={["#F0FDFA", "#EFF6FF", "#F8FAFC"]} style={styles.container}>
        <View style={styles.card}>
          <View style={styles.icon}><Ionicons name="lock-closed" size={26} color="#0F766E" /></View>
          <Text style={styles.title}>Create New Password</Text>
          <Text style={styles.subtitle}>Set a secure password for your HealthNexus account.</Text>
          {verifying ? (
            <LoadingIndicator
              message="Verifying password reset link..."
              color="#0F766E"
              variant="all"
            />
          ) : !isTokenValid ? (
            <View style={{ alignItems: "center", marginVertical: 16 }}>
              <Text style={styles.error}>{error || "This reset link is invalid or expired."}</Text>
              <TouchableOpacity onPress={() => router.replace("/login")} style={[styles.button, { backgroundColor: "#0F766E", paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12, marginTop: 12 }]}>
                <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>Return to Login</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <CustomInput label="Account Email *" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" darkTheme={false} />
              <PasswordInput label="New Password *" value={newPassword} onChangeText={setNewPassword} placeholder="Enter new password" darkTheme={false} />
              <PasswordInput label="Confirm Password *" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Re-enter new password" darkTheme={false} />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <PrimaryButton title="Update Password" onPress={handleSubmit} loading={loading} style={styles.button} />
              <TouchableOpacity onPress={() => router.replace("/login")} style={styles.back}>
                <Text style={styles.backText}>Back to Login</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8FAFC" },
  container: { flex: 1, justifyContent: "center", padding: 20 },
  card: { width: "100%", maxWidth: 460, alignSelf: "center", backgroundColor: "#FFFFFF", borderRadius: 28, padding: 24, borderWidth: 1, borderColor: "#D9F2EF", shadowColor: "#0F766E", shadowOpacity: 0.1, shadowRadius: 20, elevation: 5 },
  icon: { width: 56, height: 56, borderRadius: 18, backgroundColor: "#CCFBF1", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  title: { fontSize: 25, fontWeight: "800", color: "#0B1F44", marginBottom: 6 },
  subtitle: { color: "#64748B", lineHeight: 20, marginBottom: 20 },
  error: { color: "#DC2626", fontSize: 13, marginBottom: 12 },
  button: { marginTop: 8 },
  back: { alignItems: "center", paddingVertical: 14 },
  backText: { color: "#0F766E", fontWeight: "700" },
});
