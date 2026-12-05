import React from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AdminTheme } from "../../constants/adminTheme";

const SETTING_CATEGORIES: {
  id: string;
  label: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    id: "GENERAL_SETTINGS",
    label: "General Settings",
    description: "App identity, language, timezone and defaults",
    icon: "settings-outline",
  },
  {
    id: "USER_ACCOUNT_SETTINGS",
    label: "User & Account",
    description: "Registration, verification and account rules",
    icon: "person-circle-outline",
  },
  {
    id: "ROLE_SETTINGS",
    label: "Roles & Permissions",
    description: "Access control policies across roles",
    icon: "shield-checkmark-outline",
  },
  {
    id: "SECURITY_SETTINGS",
    label: "Security",
    description: "Password policies, MFA and session limits",
    icon: "lock-closed-outline",
  },
  {
    id: "HOSPITAL_CONFIG",
    label: "Hospital Config",
    description: "Hospital onboarding and branch settings",
    icon: "business-outline",
  },
  {
    id: "APPOINTMENT_CONFIG",
    label: "Appointment Config",
    description: "Booking windows, slot durations and rules",
    icon: "calendar-outline",
  },
  {
    id: "QUEUE_CONFIG",
    label: "Queue Config",
    description: "Live consultation queue and token behavior",
    icon: "list-outline",
  },
  {
    id: "NOTIFICATION_SETTINGS",
    label: "Notifications",
    description: "In-app alerts and reminder triggers",
    icon: "notifications-outline",
  },
  {
    id: "EMAIL_CONFIG",
    label: "Email Config",
    description: "SMTP server and outgoing email settings",
    icon: "mail-outline",
  },
  {
    id: "SMS_CONFIG",
    label: "SMS Config",
    description: "SMS gateway and OTP delivery configuration",
    icon: "chatbubble-ellipses-outline",
  },
  {
    id: "AUDIT_LOG_CONFIG",
    label: "Audit Log Settings",
    description: "Retention and event logging preferences",
    icon: "document-text-outline",
  },
  {
    id: "PRIVACY_DATA_CONFIG",
    label: "Privacy & Data",
    description: "Data retention, consent and export rules",
    icon: "eye-off-outline",
  },
  {
    id: "FILE_DOC_CONFIG",
    label: "Files & Documents",
    description: "Upload size limits and allowed formats",
    icon: "folder-open-outline",
  },
  {
    id: "BACKUP_RECOVERY_CONFIG",
    label: "Backup & Recovery",
    description: "Automated backups and restore policies",
    icon: "cloud-upload-outline",
  },
  {
    id: "MAINTENANCE_CONFIG",
    label: "Maintenance",
    description: "Scheduled downtime and maintenance mode",
    icon: "construct-outline",
  },
  {
    id: "INTEGRATIONS",
    label: "Integrations",
    description: "External services and API integrations",
    icon: "git-branch-outline",
  },
  {
    id: "SYSTEM_INFO",
    label: "System Information",
    description: "Environment version and platform diagnostics",
    icon: "information-circle-outline",
  },
  {
    id: "AUDIT_LOGS_VIEW",
    label: "View Audit Logs",
    description: "Search and inspect administrative activity",
    icon: "reader-outline",
  },
];

export default function SettingsTab() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const openSettingPage = (categoryId: string, title: string) => {
    router.push({
      pathname: "/admin/setting" as any,
      params: { category: categoryId, title },
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Platform Settings</Text>
        <Text style={styles.sectionSubtitle}>
          Select a setting category to open and configure it on its own page.
        </Text>
      </View>

      <View style={[styles.grid, isTablet && styles.gridTablet]}>
        {SETTING_CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={[styles.settingCard, isTablet && styles.settingCardTablet]}
            onPress={() => openSettingPage(cat.id, cat.label)}
            activeOpacity={0.78}
          >
            <View style={styles.iconWrap}>
              <Ionicons name={cat.icon} size={20} color={AdminTheme.primary} />
            </View>
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>{cat.label}</Text>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {cat.description}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={AdminTheme.textMuted}
            />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 20, flex: 1 },
  sectionHeader: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    marginTop: 4,
  },
  grid: {
    gap: 12,
  },
  gridTablet: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  settingCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AdminTheme.surface,
    padding: 16,
    borderRadius: AdminTheme.borderRadius.lg,
    borderWidth: 1,
    borderColor: AdminTheme.border,
    gap: 12,
    ...AdminTheme.shadows.soft,
  },
  settingCardTablet: {
    width: "48.8%",
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: AdminTheme.primary + "14",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: AdminTheme.textPrimary,
  },
  cardDesc: {
    fontSize: 12,
    color: AdminTheme.textSecondary,
    marginTop: 2,
  },
});
