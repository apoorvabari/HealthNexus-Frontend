import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { Animated, Image, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AdminTheme } from "../../constants/adminTheme";
import type { HospitalResponse } from "../../services/HospitalService";
import CustomSelect from "../inputs/CustomSelect";
import { NotificationBell } from "../ui/NotificationBell";


export type TabType = "OVERVIEW" | "DOCTORS" | "HOSPITALS" | "DEPARTMENTS" | "USERS" | "SETTINGS";

interface AdminHeaderProps {
  sessionUser: any;
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  hospitals?: HospitalResponse[];
  selectedHospitalId?: string;
  onHospitalChange?: (hospitalId: string) => void | Promise<void>;
  onLogout?: () => void;
}

export default function AdminHeader({
  sessionUser,
  activeTab,
  onTabChange,
  hospitals,
  selectedHospitalId,
  onHospitalChange,
  onLogout,
}: AdminHeaderProps) {
  const [slideAnim] = useState(() => new Animated.Value(30));
  const [fadeAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();
  }, [slideAnim, fadeAnim]);

  const formatLastLogin = (dateStr?: string) => {
    if (!dateStr) return "Unknown";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "Unknown";
    return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  };



  return (
    <Animated.View style={[styles.headerContainer, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>

      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.logoRow}>
          <View style={styles.logoIcon}>
            <Ionicons name="pulse" size={20} color="#FFF" />
          </View>
          <View>
            <Text style={styles.brandTitle}>
              Health<Text style={styles.brandTitleAccent}>Nexus</Text>
            </Text>
            <Text style={styles.brandTagline}>Your Health. Our Priority.</Text>
          </View>
        </View>

        <View style={styles.topRight}>
          <NotificationBell portalRole="admin" size={24} color="#0F766E" />
          <TouchableOpacity
            style={styles.avatarBtn}
            onPress={() => onTabChange("SETTINGS")}
            activeOpacity={0.8}
          >
            <View style={styles.avatarCircle}>
              {sessionUser?.avatarUri || sessionUser?.profilePicture || sessionUser?.profileImage ? (
                <Image source={{ uri: sessionUser.avatarUri || sessionUser.profilePicture || sessionUser.profileImage }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarText}>
                  {sessionUser?.accountName ? sessionUser.accountName.charAt(0).toUpperCase() : "A"}
                </Text>
              )}
            </View>
          </TouchableOpacity>
          {onLogout && (
            <TouchableOpacity style={styles.logoutBtn} onPress={onLogout} activeOpacity={0.7}>
              <Ionicons name="log-out-outline" size={16} color="#EF4444" />
              <Text style={styles.logoutBtnText}>Logout</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
      
      {/* Greeting & Hero Banner - Only for Dashboard (OVERVIEW) tab */}
      {activeTab === "OVERVIEW" && (
        <>
          {/* Greeting */}
          <View style={styles.greetingSection}>
            <View style={styles.greetingRow}>
              <Ionicons name="sunny" size={24} color="#FBBF24" style={{ marginRight: 8 }} />
              <Text style={styles.greetingText}>Good morning, {sessionUser?.accountName || "Admin"}</Text>
            </View>
            <Text style={styles.lastLoginText}>Last login: {formatLastLogin(sessionUser?.lastLogin)}</Text>
          </View>

          {/* Hero Banner */}
          <View style={styles.heroBanner}>
            <LinearGradient
              colors={["#E0F2FE", "#F0F9FF"]}
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <Image
              source={require("../../assets/images/hero-illustration.jpg")}
              style={styles.heroBgImage}
              resizeMode="cover"
            />
            <View style={styles.heroContent}>
              <Text style={styles.heroTag}>HEALTHNEXUS ADMIN</Text>
              <Text style={styles.heroTitle}>Manage Hospitals, Users{"\n"}and System Operations</Text>
              <Text style={styles.heroSubtitle}>Complete control over your healthcare{"\n"}infrastructure and resources.</Text>

              <View style={styles.heroBadgesContainer}>
                <View style={styles.heroBadgeItem}>
                  <Ionicons name="shield-checkmark" size={13} color="#059669" />
                  <Text style={styles.heroBadgeText}>Secure</Text>
                </View>
                <Text style={styles.heroBadgeDivider}>|</Text>
                <View style={styles.heroBadgeItem}>
                  <Ionicons name="clipboard-outline" size={13} color="#059669" />
                  <Text style={styles.heroBadgeText}>Efficient</Text>
                </View>
                <Text style={styles.heroBadgeDivider}>|</Text>
                <View style={styles.heroBadgeItem}>
                  <Ionicons name="sparkles" size={13} color="#059669" />
                  <Text style={styles.heroBadgeText}>Reliable</Text>
                </View>
              </View>
            </View>
          </View>
        </>
      )}

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: "#F8FAFC",
    paddingTop: 48,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  hospitalSelectorContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 14,
    gap: 10,
  },
  hospitalSelectorBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(15, 118, 110, 0.08)",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(15, 118, 110, 0.2)",
  },
  hospitalSelectorLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0F766E",
  },
  hospitalSelectInput: {
    marginBottom: 0,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  logoIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.5,
  },
  brandTitleAccent: {
    color: "#0F766E",
  },
  brandTagline: {
    fontSize: 10,
    color: "#64748B",
    fontWeight: "500",
  },
  topRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconBtn: {
    position: "relative",
    padding: 4,
  },
  notificationDot: {
    position: "absolute",
    top: 4,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
    borderWidth: 1,
    borderColor: "#FFF",
  },
  avatarBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(15, 118, 110, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "#0F766E",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 18,
    resizeMode: "cover",
  },
  avatarText: {
    color: "#0F766E",
    fontWeight: "bold",
    fontSize: 14,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },
  logoutBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#EF4444",
  },
  greetingSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  greetingRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  greetingText: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.5,
  },
  lastLoginText: {
    fontSize: 13,
    color: "#64748B",
    marginLeft: 32,
    marginTop: 2,
  },
  heroBanner: {
    marginHorizontal: 20,
    borderRadius: 20,
    overflow: "hidden",
    height: 180,
    marginBottom: 20,
    backgroundColor: "#F0F9FF",
    borderWidth: 1,
    borderColor: "rgba(15, 118, 110, 0.1)",
    ...AdminTheme.shadows.medium,
  },
  heroBgImage: {
    position: "absolute",
    right: -40,
    top: -20,
    width: "70%",
    height: "140%",
    opacity: 0.8,
  },
  heroContent: {
    padding: 20,
    flex: 1,
    justifyContent: "center",
  },
  heroTag: {
    fontSize: 10,
    fontWeight: "700",
    color: "#0F766E",
    letterSpacing: 1,
    marginBottom: 8,
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    lineHeight: 22,
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 11,
    color: "#475569",
    lineHeight: 16,
    marginBottom: 16,
  },
  heroBadgesContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "rgba(5, 150, 105, 0.15)",
    gap: 8,
  },
  heroBadgeItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#059669",
  },
  heroBadgeDivider: {
    fontSize: 11,
    color: "#94A3B8",
    marginHorizontal: 1,
  },
  tabScrollWrapper: {
    paddingBottom: 4,
  },
  tabContainer: {
    paddingHorizontal: 20,
    gap: 12,
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: "transparent",
  },
  tabBtnActive: {
    backgroundColor: "rgba(15, 118, 110, 0.1)",
    borderBottomWidth: 2,
    borderBottomColor: "#0F766E",
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
  tabTextActive: {
    color: "#0F766E",
    fontWeight: "700",
  },
});