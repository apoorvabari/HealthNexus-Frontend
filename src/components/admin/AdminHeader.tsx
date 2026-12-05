import React from "react";
import {
  Image,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AdminTheme } from "../../constants/adminTheme";

export type TabType =
  "OVERVIEW" | "DOCTORS" | "HOSPITALS" | "DEPARTMENTS" | "USERS" | "SETTINGS";

interface AdminHeaderProps {
  sessionUser: any;
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  onRefresh?: () => void;
  hospitals?: { id: string; hospitalName: string }[];
  activeHospitalId?: string;
  onSelectHospital?: (hospitalId: string) => void;
}

export default function AdminHeader({
  sessionUser,
  activeTab,
  onTabChange,
  onRefresh,
  hospitals = [],
  activeHospitalId,
  onSelectHospital,
}: AdminHeaderProps) {
  const router = useRouter();
  const displayName =
    sessionUser?.accountName ||
    [sessionUser?.firstName, sessionUser?.lastName].filter(Boolean).join(" ") ||
    "Admin";

  const formatLastLogin = (dateStr?: string) => {
    if (!dateStr) return "Unknown";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "Unknown";
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const tabs: { key: TabType; label: string; icon: any; badge?: number }[] = [
    { key: "OVERVIEW", label: "Analytics", icon: "pie-chart" },
    { key: "DOCTORS", label: "Verify Doctors", icon: "medkit" },
    { key: "HOSPITALS", label: "Verify Hospitals", icon: "business" },
    { key: "DEPARTMENTS", label: "Departments", icon: "git-network" },
    { key: "USERS", label: "Users", icon: "people" },
    { key: "SETTINGS", label: "Settings", icon: "settings" },
  ];

  return (
    <View style={styles.headerContainer}>
      <View style={styles.headerTop}>
        <View style={styles.userInfoRow}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
          >
            <Ionicons
              name="arrow-back"
              size={20}
              color={AdminTheme.textSecondary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push("/admin/profile" as any)}
            style={styles.avatarContainer}
            activeOpacity={0.8}
          >
            {sessionUser?.profilePicture ? (
              <Image
                source={{
                  uri: `data:image/jpeg;base64,${sessionUser.profilePicture}`,
                }}
                style={{ width: 44, height: 44, borderRadius: 22 }}
              />
            ) : (
              <Text style={styles.avatarText}>
                {displayName.charAt(0).toUpperCase()}
              </Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push("/admin/profile" as any)}
            style={styles.greetingContainer}
            activeOpacity={0.8}
          >
            <Text style={styles.greeting} numberOfLines={1} ellipsizeMode="tail">
              Good morning, {displayName} 👋
            </Text>
            <Text style={styles.subtitle} numberOfLines={1} ellipsizeMode="tail">
              Last login: {formatLastLogin(sessionUser?.lastLogin)}
            </Text>
          </TouchableOpacity>
        </View>
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={() => router.push("/admin/profile" as any)}
          >
            <Ionicons
              name="person-outline"
              size={20}
              color={AdminTheme.primaryDark}
            />
          </TouchableOpacity>
          {onRefresh && (
            <TouchableOpacity style={styles.refreshBtn} onPress={onRefresh}>
              <Ionicons
                name="refresh"
                size={20}
                color={AdminTheme.primaryDark}
              />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={() => router.replace("/logout")}
          >
            <Ionicons
              name="log-out-outline"
              size={20}
              color={AdminTheme.danger}
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.tabScrollWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabContainer}
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabBtn, isActive && styles.tabBtnActive]}
                onPress={() => onTabChange(tab.key)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={isActive ? tab.icon : `${tab.icon}-outline`}
                  size={18}
                  color={
                    isActive ? AdminTheme.primary : AdminTheme.textSecondary
                  }
                  style={{ marginRight: 8 }}
                />
                <Text
                  style={[styles.tabText, isActive && styles.tabTextActive]}
                >
                  {tab.label}
                </Text>
                {tab.badge ? (
                  <View style={styles.badgeContainer}>
                    <Text style={styles.badgeText}>{tab.badge}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: AdminTheme.surface,
    ...AdminTheme.shadows.soft,
    zIndex: 10,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 16,
    gap: 10,
  },
  userInfoRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  greetingContainer: {
    flex: 1,
    minWidth: 0,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  backBtn: {
    padding: 8,
    borderRadius: AdminTheme.borderRadius.pill,
    backgroundColor: AdminTheme.surfaceAlt,
  },
  avatarContainer: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: AdminTheme.primaryLight + "33", // 20% opacity
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: AdminTheme.primaryLight + "66",
  },
  avatarText: {
    fontSize: 16,
    fontWeight: "bold",
    color: AdminTheme.primaryDark,
  },
  greeting: {
    fontSize: 17,
    fontWeight: "800",
    color: AdminTheme.textPrimary,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12,
    color: AdminTheme.textMuted,
    marginTop: 2,
    fontWeight: "500",
  },
  logoutBtn: {
    padding: 9,
    backgroundColor: AdminTheme.dangerBg,
    borderRadius: AdminTheme.borderRadius.pill,
  },
  refreshBtn: {
    padding: 9,
    backgroundColor: AdminTheme.primaryLight + "33",
    borderRadius: AdminTheme.borderRadius.pill,
  },
  tabScrollWrapper: {
    borderTopWidth: 1,
    borderTopColor: AdminTheme.border,
  },
  tabContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: AdminTheme.borderRadius.pill,
    flexShrink: 0,
    backgroundColor: "transparent",
  },
  tabBtnActive: {
    backgroundColor: AdminTheme.primaryBg,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: AdminTheme.textSecondary,
  },
  tabTextActive: {
    color: AdminTheme.primary,
    fontWeight: "700",
  },
  badgeContainer: {
    backgroundColor: AdminTheme.danger,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 8,
  },
  badgeText: {
    color: "#FFF",
    fontSize: 11,
    fontWeight: "bold",
  },
  hospitalBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  hospitalChipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  hospitalChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: AdminTheme.borderRadius.pill,
    backgroundColor: AdminTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },
  hospitalChipActive: {
    backgroundColor: AdminTheme.primaryBg,
    borderColor: AdminTheme.primary,
  },
  hospitalChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: AdminTheme.textSecondary,
  },
  hospitalChipTextActive: {
    color: AdminTheme.primary,
    fontWeight: "700",
  },
});
