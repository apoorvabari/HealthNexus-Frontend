import React, { useState, useEffect } from "react";
import { View, StyleSheet, SafeAreaView, ActivityIndicator, ScrollView, TouchableOpacity, Text } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import {
  getSelectedHospitalId,
  getUserSession,
  setSelectedHospitalId,
} from "../../src/storage/AuthStorage";
import { getAllHospitals } from "../../src/services/HospitalService";
import type { HospitalResponse } from "../../src/services/HospitalService";
import OverviewTab from "../../src/components/admin/OverviewTab";
import DoctorsTab from "../../src/components/admin/DoctorsTab";
import HospitalsTab from "../../src/components/admin/HospitalsTab";
import DepartmentsTab from "../../src/components/admin/DepartmentsTab";
import UsersTab from "../../src/components/admin/UsersTab";
import SettingsTab from "../../src/components/admin/SettingsTab";
import AdminHeader, { TabType } from "../../src/components/admin/AdminHeader";

export default function AdminHomeScreen() {
  const router = useRouter();

  const [sessionUser, setSessionUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [hospitals, setHospitals] = useState<HospitalResponse[]>([]);
  const [selectedHospitalId, setSelectedHospitalIdState] = useState("");
  const [activeTab, setActiveTab] = useState<TabType>("OVERVIEW");
  const [refreshKey, setRefreshKey] = useState(0);

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    setRefreshKey((prev) => prev + 1);
  };

  const handleLogout = () => {
    router.push("/logout?role=admin");
  };

  useEffect(() => {
    const checkSession = async () => {
      try {
        const user = await getUserSession();
        if (!user || user.role?.toLowerCase() !== "admin") {
          router.replace("/select-portal");
          return;
        }
        setSessionUser(user);

        const hospitalData = await getAllHospitals("", 0, 1000);
        const hospitalList = hospitalData.content || [];
        setHospitals(hospitalList);

        const storedHospitalId = await getSelectedHospitalId();
        const validStoredHospital = hospitalList.some(
          (hospital) => hospital.id === storedHospitalId
        );
        const activeHospitalId = validStoredHospital
          ? storedHospitalId!
          : hospitalList[0]?.id || "";

        setSelectedHospitalIdState(activeHospitalId);
        await setSelectedHospitalId(activeHospitalId || null);
      } catch {
        router.replace("/select-portal");
      } finally {
        setLoading(false);
      }
    };
    checkSession();
  }, [router]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#8B5CF6" />
      </View>
    );
  }


  const renderTab = () => {
    switch (activeTab) {
      case "OVERVIEW": return <OverviewTab key={refreshKey} onTabChange={handleTabChange} />;
      case "DOCTORS": return <DoctorsTab key={refreshKey} />;
      case "HOSPITALS": return <HospitalsTab key={refreshKey} />;
      case "DEPARTMENTS": return <DepartmentsTab key={refreshKey} />;
      case "USERS": return <UsersTab key={refreshKey} />;
      case "SETTINGS": return <SettingsTab key={refreshKey} />;
      default: return <OverviewTab key={refreshKey} onTabChange={handleTabChange} />;
    }
  };

  const bottomTabs: { key: TabType; label: string; icon: any }[] = [
    { key: "OVERVIEW", label: "Dashboard", icon: "home" },
    { key: "HOSPITALS", label: "Hospitals", icon: "business" },
    { key: "DEPARTMENTS", label: "Departments", icon: "git-network" },
    { key: "USERS", label: "Users", icon: "person" },
    { key: "SETTINGS", label: "Settings", icon: "settings" },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.mainContainer}>
        
        <AdminHeader
          sessionUser={sessionUser}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          hospitals={hospitals}
          selectedHospitalId={selectedHospitalId}
          onHospitalChange={async (hospitalId) => {
            setSelectedHospitalIdState(hospitalId);
            await setSelectedHospitalId(hospitalId);
            setRefreshKey((prev) => prev + 1);
          }}
          onLogout={handleLogout}
        />

        <View style={{ flex: 1 }}>
          {renderTab()}
        </View>
        <View style={styles.bottomTabBar}>
          {bottomTabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity 
                key={tab.key} 
                style={styles.bottomTabBtn} 
                onPress={() => handleTabChange(tab.key)}
                activeOpacity={0.7}
              >
                <View style={[styles.iconContainer, isActive && styles.iconContainerActive]}>
                  <Ionicons 
                    name={isActive ? tab.icon : `${tab.icon}-outline`} 
                    size={20} 
                    color={isActive ? "#0F766E" : "#64748B"} 
                  />
                </View>
                <Text style={[styles.bottomTabText, isActive && styles.bottomTabTextActive]}>
                  {tab.label}
                </Text>
                {isActive && <View style={styles.activeIndicatorBar} />}
              </TouchableOpacity>
            );
          })}
        </View>

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  mainContainer: { flex: 1, backgroundColor: "#F8FAFC" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  scrollContent: { padding: 20, paddingBottom: 40 },
  bottomTabBar: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 12,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderTopColor: "rgba(226, 232, 240, 0.7)",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 10,
  },
  bottomTabBtn: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 60,
  },
  iconContainer: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  iconContainerActive: {
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 16,
  },
  bottomTabText: {
    fontSize: 11,
    fontWeight: "500",
    color: "#64748B",
    marginTop: 2,
  },
  bottomTabTextActive: {
    color: "#0F766E",
    fontWeight: "700",
  },
  activeIndicatorBar: {
    width: 32,
    height: 3,
    backgroundColor: "#0F766E",
    borderRadius: 2,
    marginTop: 3,
  },
});
