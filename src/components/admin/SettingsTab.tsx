import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { AdminTheme } from "../../constants/adminTheme";
import { AuditLogResponse, getAllSystemSettings, getAuditLogs, updateSystemSetting } from "../../services/AdminService";
import PaginationControls from "../ui/PaginationControls";
import SearchBar from "../ui/SearchBar";
import LoadingIndicator from "../ui/LoadingIndicator";
import {
  AdminProfileForm,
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
  AuditLogSettingsForm
} from "./settings/SettingsForms";

const SETTING_CATEGORIES = [
  { id: "ADMIN_PROFILE", label: "Admin Profile & Picture", icon: "person-circle-outline", desc: "Manage admin profile avatar & account details" },
  { id: "GENERAL_SETTINGS", label: "General Settings", icon: "settings-outline", desc: "General app settings and system defaults" },
  { id: "USER_ACCOUNT_SETTINGS", label: "User & Account", icon: "person-outline", desc: "Account creation & user management rules" },
  { id: "ROLE_SETTINGS", label: "Roles & Permissions", icon: "shield-checkmark-outline", desc: "Role matrices and access controls" },
  { id: "SECURITY_SETTINGS", label: "Security", icon: "lock-closed-outline", desc: "Authentication, passwords & sessions" },
  { id: "HOSPITAL_CONFIG", label: "Hospital Config", icon: "business-outline", desc: "Tenant hospital settings and limits" },
  { id: "APPOINTMENT_CONFIG", label: "Appointment Config", icon: "calendar-outline", desc: "Slot allocation & booking rules" },
  { id: "QUEUE_CONFIG", label: "Queue Config", icon: "people-outline", desc: "Token counter & queue management" },
  { id: "NOTIFICATION_SETTINGS", label: "Notifications", icon: "notifications-outline", desc: "Push alerts & reminder preferences" },
  { id: "EMAIL_CONFIG", label: "Email Config", icon: "mail-outline", desc: "SMTP & outbound email dispatch" },
  { id: "SMS_CONFIG", label: "SMS Config", icon: "chatbox-ellipses-outline", desc: "SMS gateway & SMS templates" },
  { id: "AUDIT_LOG_CONFIG", label: "Audit Log Settings", icon: "document-text-outline", desc: "Log retention & verbosity policies" },
  { id: "PRIVACY_DATA_CONFIG", label: "Privacy & Data", icon: "eye-off-outline", desc: "Data protection & privacy policies" },
  { id: "FILE_DOC_CONFIG", label: "Files & Documents", icon: "folder-open-outline", desc: "Storage, formats & upload limits" },
  { id: "BACKUP_RECOVERY_CONFIG", label: "Backup & Recovery", icon: "cloud-upload-outline", desc: "Automated backups & data recovery" },
  { id: "MAINTENANCE_CONFIG", label: "Maintenance", icon: "construct-outline", desc: "System maintenance & diagnostics" },
  { id: "INTEGRATIONS", label: "Integrations", icon: "extension-puzzle-outline", desc: "Third-party APIs & webhooks" },
  { id: "SYSTEM_INFO", label: "System Information", icon: "information-circle-outline", desc: "Server details & system state" },
  { id: "AUDIT_LOGS_VIEW", label: "View Audit Logs", icon: "list-outline", desc: "System audit trial records" },
];

interface SettingsTabProps {
  sessionUser?: any;
  onSessionUpdate?: (user: any) => void;
}

export default function SettingsTab({ sessionUser, onSessionUpdate }: SettingsTabProps) {
  
  const [activeTab, setActiveTab] = useState("ADMIN_PROFILE");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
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

  const activeCategory = SETTING_CATEGORIES.find(c => c.id === activeTab) || SETTING_CATEGORIES[0];

  const fetchSettings = async () => {
    try {
      setLoadingSettings(true);
      const data = await getAllSystemSettings();
      const dict: Record<string, any> = {};
      data.forEach(s => {
        try {
          dict[s.settingKey] = JSON.parse(s.settingValue);
        } catch {
          // Fallback if it's not JSON
          dict[s.settingKey] = s.settingValue;
        }
      });
      setSettingsDict(dict);
    } catch (err) {
      console.log("Error fetching settings", err);
      Toast.show({ type: "error", text1: "Error", text2: "Failed to load settings." });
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
    } catch (err) {
      console.log("Error fetching logs", err);
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSettings();
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (activeTab !== "AUDIT_LOGS_VIEW") {
      return;
    }

    const delayDebounceFn = setTimeout(() => {
      void fetchLogs(searchQuery, page);
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [activeTab, searchQuery, page]);

  const handleSaveSetting = async (key: string, data: any) => {
    try {
      setSaving(true);
      await updateSystemSetting({
        settingKey: key,
        settingValue: JSON.stringify(data),
        description: "Managed by Admin Portal Settings"
      });
      Toast.show({ type: "success", text1: "Settings Saved", text2: "Configuration updated successfully." });
      setSettingsDict(prev => ({ ...prev, [key]: data }));
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Save Failed", text2: err.message || "Failed to save settings." });
    } finally {
      setSaving(false);
    }
  };

  const renderActiveForm = () => {
    if (loadingSettings) {
      return (
        <LoadingIndicator
          message="Loading system configuration..."
          color={AdminTheme.primary}
          variant="all"
        />
      );
    }

    switch (activeTab) {
      case "ADMIN_PROFILE": return <AdminProfileForm sessionUser={sessionUser} onSessionUpdate={onSessionUpdate} />;
      case "GENERAL_SETTINGS": return <GeneralSettingsForm data={settingsDict["GENERAL_SETTINGS"]} onSave={handleSaveSetting} saving={saving} />;
      case "USER_ACCOUNT_SETTINGS": return <UserAccountSettingsForm data={settingsDict["USER_ACCOUNT_SETTINGS"]} onSave={handleSaveSetting} saving={saving} />;
      case "ROLE_SETTINGS": return <RolePermissionSettingsForm data={settingsDict["ROLE_SETTINGS"]} onSave={handleSaveSetting} saving={saving} />;
      case "SECURITY_SETTINGS": return <SecuritySettingsForm data={settingsDict["SECURITY_SETTINGS"]} onSave={handleSaveSetting} saving={saving} />;
      case "HOSPITAL_CONFIG": return <HospitalConfigForm data={settingsDict["HOSPITAL_CONFIG"]} onSave={handleSaveSetting} saving={saving} />;
      case "APPOINTMENT_CONFIG": return <AppointmentConfigForm data={settingsDict["APPOINTMENT_CONFIG"]} onSave={handleSaveSetting} saving={saving} />;
      case "QUEUE_CONFIG": return <QueueConfigForm data={settingsDict["QUEUE_CONFIG"]} onSave={handleSaveSetting} saving={saving} />;
      case "NOTIFICATION_SETTINGS": return <NotificationSettingsForm data={settingsDict["NOTIFICATION_SETTINGS"]} onSave={handleSaveSetting} saving={saving} />;
      case "EMAIL_CONFIG": return <EmailConfigForm data={settingsDict["EMAIL_CONFIG"]} onSave={handleSaveSetting} saving={saving} />;
      case "SMS_CONFIG": return <SmsConfigForm data={settingsDict["SMS_CONFIG"]} onSave={handleSaveSetting} saving={saving} />;
      case "AUDIT_LOG_CONFIG": return <AuditLogSettingsForm data={settingsDict["AUDIT_LOG_CONFIG"]} onSave={handleSaveSetting} saving={saving} />;
      case "PRIVACY_DATA_CONFIG": return <PrivacyDataForm data={settingsDict["PRIVACY_DATA_CONFIG"]} onSave={handleSaveSetting} saving={saving} />;
      case "FILE_DOC_CONFIG": return <FileDocumentForm data={settingsDict["FILE_DOC_CONFIG"]} onSave={handleSaveSetting} saving={saving} />;
      case "BACKUP_RECOVERY_CONFIG": return <BackupRecoveryForm data={settingsDict["BACKUP_RECOVERY_CONFIG"]} onSave={handleSaveSetting} saving={saving} />;
      case "MAINTENANCE_CONFIG": return <MaintenanceForm data={settingsDict["MAINTENANCE_CONFIG"]} onSave={handleSaveSetting} saving={saving} />;
      case "INTEGRATIONS": return <IntegrationsForm data={settingsDict["INTEGRATIONS"]} onSave={handleSaveSetting} saving={saving} />;
      case "SYSTEM_INFO": return <SystemInformation />;
      case "AUDIT_LOGS_VIEW": return renderAuditLogs();
      default: return null;
    }
  };

  const renderAuditLogs = () => (
    <View style={styles.card}>
      <Text style={styles.title}>System Audit Logs</Text>
      <Text style={styles.description}>Track all administrative actions and security events.</Text>
      
      <SearchBar
        value={searchQuery}
        onChangeText={(text) => {
          setSearchQuery(text);
          setPage(0);
        }}
        placeholder="Search audit logs..."
      />

      {loadingLogs ? (
        <LoadingIndicator
          message="Loading system audit logs..."
          color={AdminTheme.primary}
          variant="all"
        />
      ) : logs.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>No audit logs found.</Text>
        </View>
      ) : (
        <View>
          {logs.map((l: any) => {
            let actionColor = AdminTheme.textMuted;
            if (l.action.includes("CREATE") || l.action.includes("ADD")) actionColor = AdminTheme.success;
            if (l.action.includes("UPDATE") || l.action.includes("EDIT")) actionColor = AdminTheme.info;
            if (l.action.includes("DELETE") || l.action.includes("REMOVE")) actionColor = AdminTheme.danger;
            if (l.action.includes("LOGIN") || l.action.includes("AUTH")) actionColor = AdminTheme.primary;

            return (
              <View key={l.id} style={[styles.logItem, { borderLeftColor: actionColor }]}>
                <View style={styles.logHeader}>
                  <Text style={[styles.logAction, { color: actionColor }]}>{l.action}</Text>
                  <Text style={styles.logTime}>{new Date(l.timestamp).toLocaleString()}</Text>
                </View>
                <Text style={[styles.logDetails, { marginBottom: 4 }]}>Entity: {l.entityName} ({l.entityId})</Text>
                {l.performedBy && <Text style={[styles.logDetails, { marginBottom: 4 }]}>Performed By: {l.performedBy}</Text>}
                <Text style={styles.logDetails}>{l.details}</Text>
              </View>
            );
          })}
        </View>
      )}

      {!loadingLogs && logs.length > 0 && (
        <PaginationControls currentPage={page} totalPages={totalPages} totalElements={totalElements} onPageChange={setPage} />
      )}
    </View>
  );

  const renderSidebarContent = () => (
    <View style={styles.sidebarInner}>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        {SETTING_CATEGORIES.map(cat => {
          const isActive = activeTab === cat.id;
          return (
            <TouchableOpacity 
              key={cat.id} 
              style={[styles.sidebarItem, isActive && styles.sidebarItemActive]}
              onPress={() => {
                setActiveTab(cat.id);
                setIsSidebarOpen(false);
              }}
              activeOpacity={0.7}
            >
              <View style={[styles.sidebarItemIconBox, isActive && styles.sidebarItemIconBoxActive]}>
                <Ionicons 
                  name={cat.icon as any} 
                  size={18} 
                  color={isActive ? AdminTheme.primary : AdminTheme.textSecondary} 
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sidebarText, isActive && styles.sidebarTextActive]}>
                  {cat.label}
                </Text>
              </View>
              {isActive && (
                <Ionicons name="chevron-forward" size={16} color={AdminTheme.primary} />
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* HEADER WITH 3 HORIZONTAL BARS ICON BUTTON & CURRENT CATEGORY DISPLAY */}
      <View style={styles.topControlBar}>
        <View style={styles.topLeftControls}>
          <TouchableOpacity 
            style={styles.hamburgerButton} 
            onPress={() => setIsSidebarOpen(!isSidebarOpen)}
            activeOpacity={0.7}
          >
            <Ionicons name="menu" size={22} color="#FFFFFF" />
            <Text style={styles.hamburgerButtonText}>Settings Menu</Text>
          </TouchableOpacity>

          <View style={styles.activePill}>
            <Ionicons name={activeCategory.icon as any} size={16} color={AdminTheme.primary} />
            <Text style={styles.activePillText} numberOfLines={1} ellipsizeMode="tail">
              {activeCategory.label}
            </Text>
          </View>
        </View>
      </View>

      {/* MODAL SIDEBAR DRAWER PANEL (OPENS WHEN 3 HORIZONTAL BARS BUTTON IS CLICKED) */}
      <Modal
        visible={isSidebarOpen}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsSidebarOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <TouchableOpacity 
            style={styles.drawerBackdrop} 
            activeOpacity={1} 
            onPress={() => setIsSidebarOpen(false)} 
          />
          <View style={styles.drawerContainer}>
            <View style={styles.drawerTopHeader}>
              <View style={styles.drawerTitleRow}>
                <Ionicons name="menu" size={22} color={AdminTheme.primary} />
                <Text style={styles.drawerTitle}>Settings</Text>
              </View>
              <TouchableOpacity 
                style={styles.closeButton} 
                onPress={() => setIsSidebarOpen(false)}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={22} color={AdminTheme.textSecondary} />
              </TouchableOpacity>
            </View>

            {renderSidebarContent()}
          </View>
        </View>
      </Modal>

      {/* MAIN CONTENT AREA */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <View style={styles.mainContent}>
          {renderActiveForm()}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  
  topControlBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: AdminTheme.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: AdminTheme.borderRadius.lg,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: AdminTheme.border,
    ...AdminTheme.shadows.soft,
  },
  topLeftControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    flexWrap: "nowrap",
  },
  hamburgerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: AdminTheme.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: AdminTheme.borderRadius.md,
    ...AdminTheme.shadows.soft,
    flexShrink: 0,
  },
  hamburgerButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 13,
  },
  activePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: AdminTheme.primary + "12",
    borderColor: AdminTheme.primary + "30",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: AdminTheme.borderRadius.pill,
    flex: 1,
    minWidth: 0,
  },
  activePillText: {
    fontSize: 13,
    fontWeight: "700",
    color: AdminTheme.primary,
    flexShrink: 1,
  },

  /* DRAWER MODAL STYLES */
  drawerOverlay: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(15, 23, 42, 0.45)",
  },
  drawerBackdrop: {
    flex: 1,
  },
  drawerContainer: {
    width: 320,
    maxWidth: "85%",
    backgroundColor: AdminTheme.surface,
    height: "100%",
    elevation: 10,
    shadowColor: "#000000",
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  drawerTopHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: AdminTheme.border,
    backgroundColor: AdminTheme.surfaceAlt,
  },
  drawerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  drawerTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
  },
  closeButton: {
    padding: 6,
    borderRadius: AdminTheme.borderRadius.sm,
    backgroundColor: AdminTheme.surface,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },

  /* SIDEBAR INNER STYLES */
  sidebarInner: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  sidebarHeader: {
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: AdminTheme.border,
  },
  sidebarTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  sidebarHeaderTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
  },
  sidebarHeaderSubtitle: {
    fontSize: 12,
    color: AdminTheme.textMuted,
  },

  sidebarItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: AdminTheme.borderRadius.md,
    marginBottom: 6,
  },
  sidebarItemActive: {
    backgroundColor: AdminTheme.primary + "14",
    borderWidth: 1,
    borderColor: AdminTheme.primary + "30",
  },
  sidebarItemIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: AdminTheme.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  sidebarItemIconBoxActive: {
    backgroundColor: AdminTheme.primary + "20",
  },
  sidebarText: {
    fontSize: 14,
    color: AdminTheme.textSecondary,
    fontWeight: "600",
  },
  sidebarTextActive: {
    color: AdminTheme.primary,
    fontWeight: "bold",
  },

  layoutWrapper: {
    flexDirection: "row",
    flex: 1,
  },
  mainContent: {
    flex: 1,
  },

  center: { padding: 40, alignItems: "center" },
  card: { backgroundColor: AdminTheme.surface, padding: 20, borderRadius: AdminTheme.borderRadius.lg, ...AdminTheme.shadows.medium, borderWidth: 1, borderColor: AdminTheme.border },
  title: { fontSize: 18, fontWeight: "bold", color: AdminTheme.textPrimary, marginBottom: 8 },
  description: { fontSize: 13, color: AdminTheme.textSecondary, marginBottom: 20 },
  
  emptyState: { padding: 30, alignItems: "center", backgroundColor: AdminTheme.surfaceAlt, borderRadius: 12 },
  emptyStateText: { color: AdminTheme.textSecondary },
  
  logItem: { backgroundColor: AdminTheme.surface, padding: 20, borderRadius: AdminTheme.borderRadius.lg, marginBottom: 16, borderLeftWidth: 4, borderWidth: 1, borderColor: AdminTheme.border, ...AdminTheme.shadows.soft },
  logHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  logAction: { fontSize: 14, fontWeight: "bold" },
  logTime: { fontSize: 12, color: AdminTheme.textMuted },
  logDetails: { fontSize: 13, color: AdminTheme.textSecondary },
});

