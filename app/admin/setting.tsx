import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";

import { AdminTheme } from "../../src/constants/adminTheme";
import { getUserSession } from "../../src/storage/AuthStorage";
import {
  AuditLogResponse,
  getAllSystemSettings,
  getAuditLogs,
  updateSystemSetting,
} from "../../src/services/AdminService";
import PaginationControls from "../../src/components/ui/PaginationControls";
import SearchBar from "../../src/components/ui/SearchBar";
import {
  GeneralSettingsForm,
  UserAccountSettingsForm,
  RolePermissionSettingsForm,
  SecuritySettingsForm,
  HospitalConfigForm,
  AppointmentConfigForm,
  QueueConfigForm,
  NotificationSettingsForm,
  EmailConfigForm,
  SmsConfigForm,
  PrivacyDataForm,
  FileDocumentForm,
  BackupRecoveryForm,
  MaintenanceForm,
  IntegrationsForm,
  SystemInformation,
  AuditLogSettingsForm,
} from "../../src/components/admin/settings/SettingsForms";

const CATEGORY_TITLES: Record<string, string> = {
  GENERAL_SETTINGS: "General Settings",
  USER_ACCOUNT_SETTINGS: "User & Account",
  ROLE_SETTINGS: "Roles & Permissions",
  SECURITY_SETTINGS: "Security",
  HOSPITAL_CONFIG: "Hospital Config",
  APPOINTMENT_CONFIG: "Appointment Config",
  QUEUE_CONFIG: "Queue Config",
  NOTIFICATION_SETTINGS: "Notifications",
  EMAIL_CONFIG: "Email Config",
  SMS_CONFIG: "SMS Config",
  AUDIT_LOG_CONFIG: "Audit Log Settings",
  PRIVACY_DATA_CONFIG: "Privacy & Data",
  FILE_DOC_CONFIG: "Files & Documents",
  BACKUP_RECOVERY_CONFIG: "Backup & Recovery",
  MAINTENANCE_CONFIG: "Maintenance",
  INTEGRATIONS: "Integrations",
  SYSTEM_INFO: "System Information",
  AUDIT_LOGS_VIEW: "View Audit Logs",
};

export default function AdminSettingDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; title?: string }>();
  const category =
    typeof params.category === "string" && params.category
      ? params.category
      : "GENERAL_SETTINGS";
  const pageTitle =
    (typeof params.title === "string" && params.title) ||
    CATEGORY_TITLES[category] ||
    "Platform Setting";

  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isTablet = width >= 768;
  const horizontalPadding = isTablet ? 28 : isCompact ? 14 : 20;

  const [authChecked, setAuthChecked] = useState(false);
  const [settingsDict, setSettingsDict] = useState<Record<string, any>>({});
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [saving, setSaving] = useState(false);

  // Audit Logs State
  const [logs, setLogs] = useState<AuditLogResponse[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const user = await getUserSession();
        if (!user || user.role?.toLowerCase() !== "admin") {
          router.replace("/select-portal");
          return;
        }
        setAuthChecked(true);
      } catch {
        router.replace("/select-portal");
      }
    };
    checkSession();
  }, []);

  useEffect(() => {
    if (!authChecked) return;
    if (category === "AUDIT_LOGS_VIEW") {
      setLoadingSettings(false);
      fetchLogs(searchQuery, page);
    } else if (category === "SYSTEM_INFO") {
      setLoadingSettings(false);
    } else {
      fetchSettings();
    }
  }, [authChecked, category]);

  useEffect(() => {
    if (!authChecked || category !== "AUDIT_LOGS_VIEW") return;
    fetchLogs(searchQuery, page);
  }, [page]);

  useEffect(() => {
    if (!authChecked || category !== "AUDIT_LOGS_VIEW") return;
    const delayDebounceFn = setTimeout(() => {
      if (page === 0) fetchLogs(searchQuery, 0);
      else setPage(0);
    }, 500);
    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const fetchSettings = async () => {
    try {
      setLoadingSettings(true);
      const data = await getAllSystemSettings();
      const dict: Record<string, any> = {};
      data.forEach((s) => {
        try {
          dict[s.settingKey] = JSON.parse(s.settingValue);
        } catch {
          dict[s.settingKey] = s.settingValue;
        }
      });
      setSettingsDict(dict);
    } catch {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Failed to load settings.",
      });
    } finally {
      setLoadingSettings(false);
    }
  };

  const fetchLogs = async (search = "", pageNum = 0) => {
    try {
      setLoadingLogs(true);
      const data = await getAuditLogs(search, pageNum, 10);
      setLogs(data.content || []);
      setTotalPages(data.totalPages || 0);
      setTotalElements(data.totalElements || 0);
    } catch {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Failed to load audit logs.",
      });
    } finally {
      setLoadingLogs(false);
    }
  };

  const handleSaveSetting = async (key: string, data: any) => {
    try {
      setSaving(true);
      await updateSystemSetting({
        settingKey: key,
        settingValue: JSON.stringify(data),
        description: "Managed by Admin Portal Settings",
      });
      Toast.show({
        type: "success",
        text1: "Settings Saved",
        text2: "Configuration updated successfully.",
      });
      setSettingsDict((prev) => ({ ...prev, [key]: data }));
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Save Failed",
        text2: err.message || "Failed to save settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRefresh = () => {
    if (category === "AUDIT_LOGS_VIEW") {
      fetchLogs(searchQuery, page);
    } else if (category !== "SYSTEM_INFO") {
      fetchSettings();
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/admin/home");
    }
  };

  const renderAuditLogs = () => (
    <View style={styles.card}>
      <Text style={styles.title}>System Audit Logs</Text>
      <Text style={styles.description}>
        Track all administrative actions and security events.
      </Text>

      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Search audit logs..."
      />

      {loadingLogs ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={AdminTheme.primary} />
        </View>
      ) : logs.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>No audit logs found.</Text>
        </View>
      ) : (
        <View>
          {logs.map((l: any) => {
            let actionColor = AdminTheme.textMuted;
            if (l.action.includes("CREATE") || l.action.includes("ADD"))
              actionColor = AdminTheme.success;
            if (l.action.includes("UPDATE") || l.action.includes("EDIT"))
              actionColor = AdminTheme.info;
            if (l.action.includes("DELETE") || l.action.includes("REMOVE"))
              actionColor = AdminTheme.danger;
            if (l.action.includes("LOGIN") || l.action.includes("AUTH"))
              actionColor = AdminTheme.primary;

            return (
              <View
                key={l.id}
                style={[styles.logItem, { borderLeftColor: actionColor }]}
              >
                <View style={styles.logHeader}>
                  <Text style={[styles.logAction, { color: actionColor }]}>
                    {l.action}
                  </Text>
                  <Text style={styles.logTime}>
                    {new Date(l.timestamp).toLocaleString()}
                  </Text>
                </View>
                <Text style={[styles.logDetails, { marginBottom: 4 }]}>
                  Entity: {l.entityName} ({l.entityId})
                </Text>
                {l.performedBy && (
                  <Text style={[styles.logDetails, { marginBottom: 4 }]}>
                    Performed By: {l.performedBy}
                  </Text>
                )}
                <Text style={styles.logDetails}>{l.details}</Text>
              </View>
            );
          })}
        </View>
      )}

      {!loadingLogs && logs.length > 0 && (
        <PaginationControls
          currentPage={page}
          totalPages={totalPages}
          totalElements={totalElements}
          onPageChange={setPage}
        />
      )}
    </View>
  );

  const renderSettingBody = () => {
    if (loadingSettings) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={AdminTheme.primary} />
          <Text style={{ marginTop: 10, color: AdminTheme.textSecondary }}>
            Loading configuration...
          </Text>
        </View>
      );
    }

    switch (category) {
      case "GENERAL_SETTINGS":
        return (
          <GeneralSettingsForm
            data={settingsDict["GENERAL_SETTINGS"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "USER_ACCOUNT_SETTINGS":
        return (
          <UserAccountSettingsForm
            data={settingsDict["USER_ACCOUNT_SETTINGS"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "ROLE_SETTINGS":
        return (
          <RolePermissionSettingsForm
            data={settingsDict["ROLE_SETTINGS"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "SECURITY_SETTINGS":
        return (
          <SecuritySettingsForm
            data={settingsDict["SECURITY_SETTINGS"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "HOSPITAL_CONFIG":
        return (
          <HospitalConfigForm
            data={settingsDict["HOSPITAL_CONFIG"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "APPOINTMENT_CONFIG":
        return (
          <AppointmentConfigForm
            data={settingsDict["APPOINTMENT_CONFIG"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "QUEUE_CONFIG":
        return (
          <QueueConfigForm
            data={settingsDict["QUEUE_CONFIG"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "NOTIFICATION_SETTINGS":
        return (
          <NotificationSettingsForm
            data={settingsDict["NOTIFICATION_SETTINGS"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "EMAIL_CONFIG":
        return (
          <EmailConfigForm
            data={settingsDict["EMAIL_CONFIG"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "SMS_CONFIG":
        return (
          <SmsConfigForm
            data={settingsDict["SMS_CONFIG"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "AUDIT_LOG_CONFIG":
        return (
          <AuditLogSettingsForm
            data={settingsDict["AUDIT_LOG_CONFIG"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "PRIVACY_DATA_CONFIG":
        return (
          <PrivacyDataForm
            data={settingsDict["PRIVACY_DATA_CONFIG"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "FILE_DOC_CONFIG":
        return (
          <FileDocumentForm
            data={settingsDict["FILE_DOC_CONFIG"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "BACKUP_RECOVERY_CONFIG":
        return (
          <BackupRecoveryForm
            data={settingsDict["BACKUP_RECOVERY_CONFIG"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "MAINTENANCE_CONFIG":
        return (
          <MaintenanceForm
            data={settingsDict["MAINTENANCE_CONFIG"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "INTEGRATIONS":
        return (
          <IntegrationsForm
            data={settingsDict["INTEGRATIONS"]}
            onSave={handleSaveSetting}
            saving={saving}
          />
        );
      case "SYSTEM_INFO":
        return <SystemInformation />;
      case "AUDIT_LOGS_VIEW":
        return renderAuditLogs();
      default:
        return (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>Setting not found.</Text>
          </View>
        );
    }
  };

  if (!authChecked) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={AdminTheme.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient
        colors={["#F8FAFC", "#F1F5F9", "#E0E7FF"]}
        style={styles.gradientContainer}
      >
        <View
          style={[styles.topHeader, { paddingHorizontal: horizontalPadding }]}
        >
          <View style={styles.topHeaderLeft}>
            <TouchableOpacity onPress={handleBack} style={styles.iconBtn}>
              <Ionicons
                name="arrow-back"
                size={20}
                color={AdminTheme.textSecondary}
              />
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.breadcrumb}>Platform Settings</Text>
              <Text
                style={styles.headerTitle}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {pageTitle}
              </Text>
            </View>
          </View>
          {category !== "SYSTEM_INFO" && (
            <TouchableOpacity onPress={handleRefresh} style={styles.iconBtn}>
              <Ionicons
                name="refresh"
                size={20}
                color={AdminTheme.primaryDark}
              />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: horizontalPadding },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {renderSettingBody()}
        </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: AdminTheme.background },
  gradientContainer: { flex: 1 },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    backgroundColor: AdminTheme.surface,
    borderBottomWidth: 1,
    borderBottomColor: AdminTheme.border,
  },
  topHeaderLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginRight: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: AdminTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: AdminTheme.border,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  breadcrumb: {
    fontSize: 11,
    fontWeight: "600",
    color: AdminTheme.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: AdminTheme.textPrimary,
  },
  scrollContent: {
    paddingVertical: 20,
    paddingBottom: 40,
    width: "100%",
  },
  center: { padding: 40, alignItems: "center", justifyContent: "center" },
  card: {
    backgroundColor: AdminTheme.surface,
    padding: 20,
    borderRadius: AdminTheme.borderRadius.lg,
    ...AdminTheme.shadows.medium,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
    marginBottom: 8,
  },
  description: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    marginBottom: 20,
  },
  emptyState: {
    padding: 30,
    alignItems: "center",
    backgroundColor: AdminTheme.surfaceAlt,
    borderRadius: 12,
  },
  emptyStateText: { color: AdminTheme.textSecondary },
  logItem: {
    backgroundColor: AdminTheme.surface,
    padding: 20,
    borderRadius: AdminTheme.borderRadius.lg,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: AdminTheme.border,
    ...AdminTheme.shadows.soft,
  },
  logHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    flexWrap: "wrap",
    gap: 6,
  },
  logAction: { fontSize: 14, fontWeight: "bold" },
  logTime: { fontSize: 12, color: AdminTheme.textMuted },
  logDetails: { fontSize: 13, color: AdminTheme.textSecondary },
});
