import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import {
  getUserSession,
  updateSessionHospital,
} from "../../src/storage/AuthStorage";
import {
  getAllHospitals,
  HospitalResponse,
} from "../../src/services/HospitalService";
import OverviewTab from "../../src/components/admin/OverviewTab";
import DoctorsTab from "../../src/components/admin/DoctorsTab";
import HospitalsTab from "../../src/components/admin/HospitalsTab";
import DepartmentsTab from "../../src/components/admin/DepartmentsTab";
import UsersTab from "../../src/components/admin/UsersTab";
import SettingsTab from "../../src/components/admin/SettingsTab";
import AdminHeader, { TabType } from "../../src/components/admin/AdminHeader";
import { AdminTheme } from "../../src/constants/adminTheme";

export default function AdminHomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isTablet = width >= 768;
  const horizontalPadding = isTablet ? 28 : isCompact ? 14 : 20;

  const [sessionUser, setSessionUser] = useState<any>(null);
  const [hospitals, setHospitals] = useState<HospitalResponse[]>([]);
  const [activeHospitalId, setActiveHospitalId] = useState<string | undefined>(
    undefined,
  );
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>("OVERVIEW");
  const [refreshKey, setRefreshKey] = useState(0);
  const [doctorsFilterPreset, setDoctorsFilterPreset] = useState<
    "NEEDS_VERIFICATION" | "NEEDS_ASSIGNMENT" | "APPROVED" | "ALL" | undefined
  >(undefined);
  const [doctorsSearchPreset, setDoctorsSearchPreset] = useState<
    string | undefined
  >(undefined);

  const handleTabChange = (tab: TabType) => {
    setDoctorsFilterPreset(undefined);
    setDoctorsSearchPreset(undefined);
    setActiveTab(tab);
    setRefreshKey((prev) => prev + 1);
  };

  const handleNavigateToDoctors = (opts?: {
    filter?: "NEEDS_VERIFICATION" | "NEEDS_ASSIGNMENT" | "APPROVED" | "ALL";
    search?: string;
  }) => {
    setDoctorsFilterPreset(opts?.filter);
    setDoctorsSearchPreset(opts?.search);
    setActiveTab("DOCTORS");
    setRefreshKey((prev) => prev + 1);
  };

  const handleSelectHospital = async (hospitalId: string) => {
    setActiveHospitalId(hospitalId);
    await updateSessionHospital(hospitalId);
    setSessionUser((prev: any) =>
      prev ? { ...prev, activeHospitalId: hospitalId } : prev,
    );
    setRefreshKey((prev) => prev + 1);
  };

  useEffect(() => {
    const checkSession = async () => {
      try {
        const user = await getUserSession();
        if (!user || user.role?.toLowerCase() !== "admin") {
          router.replace("/select-portal");
          return;
        }
        let resolvedHospitalId = user.activeHospitalId;
        try {
          const hospPage = await getAllHospitals("", 0, 50);
          const list = hospPage?.content || [];
          setHospitals(list);
          if (list.length > 0) {
            const validExisting =
              resolvedHospitalId &&
              list.some((h) => h.id === resolvedHospitalId);
            if (!validExisting) {
              resolvedHospitalId = list[0].id;
              await updateSessionHospital(resolvedHospitalId);
            }
          } else {
            resolvedHospitalId = undefined;
          }
        } catch {
          // Allow Admin dashboard to load even before first hospital is created
        }
        setActiveHospitalId(resolvedHospitalId);
        setSessionUser({ ...user, activeHospitalId: resolvedHospitalId });
      } catch (e) {
        router.replace("/select-portal");
      } finally {
        setLoading(false);
      }
    };
    checkSession();
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#8B5CF6" />
      </View>
    );
  }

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

  const renderTab = () => {
    switch (activeTab) {
      case "OVERVIEW":
        return <OverviewTab key={refreshKey} onNavigateTab={handleTabChange} />;
      case "DOCTORS":
        return (
          <DoctorsTab
            key={refreshKey}
            initialFilter={doctorsFilterPreset}
            initialSearch={doctorsSearchPreset}
            hospitals={hospitals}
            activeHospitalId={activeHospitalId}
            onSelectHospital={handleSelectHospital}
          />
        );
      case "HOSPITALS":
        return <HospitalsTab key={refreshKey} />;
      case "DEPARTMENTS":
        return (
          <DepartmentsTab
            key={refreshKey}
            onNavigateToDoctors={handleNavigateToDoctors}
          />
        );
      case "USERS":
        return <UsersTab key={refreshKey} />;
      case "SETTINGS":
        return <SettingsTab key={refreshKey} />;
      default:
        return <OverviewTab key={refreshKey} onNavigateTab={handleTabChange} />;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient
        colors={["#F8FAFC", "#F1F5F9", "#E0E7FF"]}
        style={styles.gradientContainer}
      >
        <AdminHeader
          sessionUser={sessionUser}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          onRefresh={() => setRefreshKey((prev) => prev + 1)}
          hospitals={hospitals}
          activeHospitalId={activeHospitalId}
          onSelectHospital={handleSelectHospital}
        />

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          {renderTab()}
        </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: AdminTheme.background },
  gradientContainer: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    width: "100%",
  },
});
