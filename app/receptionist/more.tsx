import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { clearAuth } from "../../src/storage/AuthStorage";

export default function ReceptionistMoreScreen() {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await clearAuth();
    } catch (e) {
      console.warn("Logout error:", e);
    }
    router.replace("/login?role=receptionist" as any);
  };

  const menuOptions = [
    {
      title: "Patient Check-In",
      subtitle: "Check in patient and assign to doctor queue",
      icon: "checkmark-circle-outline",
      route: "/receptionist/check-in",
      iconColor: "#059669",
    },
    {
      title: "Live Queue Board",
      subtitle: "Track waiting and in-consultation queues",
      icon: "time-outline",
      route: "/receptionist/queue",
      iconColor: "#D97706",
    },
    {
      title: "Edit Profile",
      subtitle: "Update staff details & photo",
      icon: "person-outline",
      route: "/receptionist/edit-profile",
      iconColor: "#0284C7",
    },
    {
      title: "Appointments Overview",
      subtitle: "View & filter patient bookings",
      icon: "calendar-outline",
      route: "/receptionist/appointments",
      iconColor: "#0F766E",
    },
    {
      title: "Register New Patient",
      subtitle: "Add new patient records",
      icon: "person-add-outline",
      route: "/receptionist/register-patient",
      iconColor: "#6D28D9",
    },
    {
      title: "Patient Directory",
      subtitle: "Search & view patient list",
      icon: "people-outline",
      route: "/receptionist/patients",
      iconColor: "#1D4ED8",
    },
  ];

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/receptionist/home");
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={handleBack}>
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Reception Options</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Quick Settings & Tools</Text>
          {menuOptions.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={styles.optionCard}
              onPress={() => router.push(item.route as any)}
              activeOpacity={0.7}
            >
              <View style={[styles.iconContainer, { backgroundColor: `${item.iconColor}15` }]}>
                <Ionicons name={item.icon as any} size={22} color={item.iconColor} />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>{item.title}</Text>
                <Text style={styles.optionSubtitle}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Account</Text>
          <TouchableOpacity
            style={[styles.optionCard, styles.logoutCard]}
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <View style={[styles.iconContainer, { backgroundColor: "#FEE2E2" }]}>
              <Ionicons name="log-out-outline" size={22} color="#DC2626" />
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={[styles.optionTitle, { color: "#DC2626" }]}>Log Out</Text>
              <Text style={styles.optionSubtitle}>Sign out of receptionist workspace</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#DC2626" />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/home' as any)} activeOpacity={0.8}>
          <Ionicons name="home-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/appointments' as any)} activeOpacity={0.8}>
          <Ionicons name="calendar-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>Appointments</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/patients' as any)} activeOpacity={0.8}>
          <Ionicons name="people-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>Patients</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/more' as any)} activeOpacity={0.8}>
          <Ionicons name="menu" size={22} color="#7C3AED" />
          <Text style={[styles.navText, styles.activeNavText]}>More</Text>
          <View style={styles.activeTabIndicator} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#0F172A" },
  scrollContent: { padding: 16, paddingBottom: 100 },
  section: { marginBottom: 20 },
  sectionHeader: { fontSize: 13, fontWeight: "700", color: "#64748B", textTransform: "uppercase", marginBottom: 8, letterSpacing: 0.5 },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  logoutCard: {
    borderColor: "#FCA5A5",
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  optionTextContainer: { flex: 1 },
  optionTitle: { fontSize: 15, fontWeight: "600", color: "#0F172A" },
  optionSubtitle: { fontSize: 12, color: "#64748B", marginTop: 2 },
  bottomNav: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    marginHorizontal: 16,
    marginBottom: "4%",
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.7)",
    height: 60,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 10,
  },
  navItem: { alignItems: "center", justifyContent: "center", flex: 1 },
  navText: { fontSize: 11, color: "#64748B", marginTop: 2, fontWeight: "600" },
  activeNavText: { color: "#7C3AED", fontWeight: "800" },
  activeTabIndicator: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: "#7C3AED", marginTop: 2 },
});
