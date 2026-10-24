import React from "react";
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Text,
  StyleSheet,
  ScrollView,
  Image,
  View,
  TouchableOpacity,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import PrimaryButton from "../../src/components/buttons/PrimaryButton";

export default function AdminRegisterScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient
        colors={["#F8FAFC", "#F1F5F9", "#F3E8FF"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientContainer}
      >
        <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.replace("/login?role=Admin")}
            activeOpacity={0.75}
          >
            <Ionicons name="arrow-back" size={16} color="#64748B" />
            <Text style={styles.backText}>Back to Login</Text>
          </TouchableOpacity>

          <Image
            source={require("../../src/assets/images/healthnexus-logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />

          <View style={styles.formCard}>
            <View style={styles.badgeContainer}>
              <Text style={styles.badgeText}>🛡️ ACCESS RESTRICTED</Text>
            </View>

            <Text style={styles.title}>Administrator Account</Text>

            <Text style={styles.description}>
              Administrator accounts are created and assigned by the
              HealthNexus system administrator. Public registration is not
              available for administrator accounts.
            </Text>

            <PrimaryButton
              title="Back to Login"
              onPress={() => router.replace("/login?role=Admin")}
              style={styles.actionBtn}
            />
          </View>
        </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  gradientContainer: { flex: 1 },
  container: {
    flexGrow: 1,
    padding: 24,
    justifyContent: "center",
    maxWidth: 520,
    alignSelf: "center",
    width: "100%",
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
  logo: { width: 72, height: 72, alignSelf: "center", marginBottom: 20 },
  formCard: {
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    borderRadius: 24,
    padding: 28,
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.4)",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
    alignItems: "center",
  },
  badgeContainer: {
    backgroundColor: "rgba(139, 92, 246, 0.1)",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.5)",
  },
  badgeText: { color: "#8B5CF6", fontSize: 12, fontWeight: "800", letterSpacing: 0.5 },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0F172A",
    textAlign: "center",
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: "#64748B",
    textAlign: "center",
    marginBottom: 24,
  },
  actionBtn: { width: "100%", backgroundColor: "#8B5CF6" },
});
