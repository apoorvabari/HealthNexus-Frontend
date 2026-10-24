import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';

import AdminHeader, { TabType } from "../../src/components/admin/AdminHeader";
import DepartmentsTab from "../../src/components/admin/DepartmentsTab";
import DoctorsTab from "../../src/components/admin/DoctorsTab";
import HospitalsTab from "../../src/components/admin/HospitalsTab";
import OverviewTab from "../../src/components/admin/OverviewTab";
import SettingsTab from "../../src/components/admin/SettingsTab";
import UsersTab from "../../src/components/admin/UsersTab";
import FloatingChatWidget from "../../src/components/ui/FloatingChatWidget";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";
import type { HospitalResponse } from "../../src/services/HospitalService";
import { getAllHospitals } from "../../src/services/HospitalService";
import {
  getSelectedHospitalId,
  getUserProfilePic,
  getUserSession,
  setSelectedHospitalId,
} from "../../src/storage/AuthStorage";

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

        const userId = user.id || user.userId;
        if (userId) {
          const pic = await getUserProfilePic(userId);
          if (pic) {
            user.avatarUri = pic;
            user.profilePicture = pic;
            user.profileImage = pic;
          }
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
      <LoadingIndicator
        message="Loading Admin Workspace..."
        color="#4F46E5"
        fullScreen
        variant="all"
      />
    );
  }


  const renderTab = () => {
    switch (activeTab) {
      case "OVERVIEW": return <OverviewTab key={refreshKey} onTabChange={handleTabChange} />;
      case "DOCTORS": return (
        <DoctorsTab
          key={refreshKey}
          hospitals={hospitals}
          selectedHospitalId={selectedHospitalId}
          onHospitalChange={async (hospitalId) => {
            setSelectedHospitalIdState(hospitalId);
            await setSelectedHospitalId(hospitalId);
            setRefreshKey((prev) => prev + 1);
          }}
        />
      );
      case "HOSPITALS": return (
        <HospitalsTab
          key={refreshKey}
          selectedHospitalId={selectedHospitalId}
          onHospitalChange={async (hospitalId) => {
            setSelectedHospitalIdState(hospitalId);
            await setSelectedHospitalId(hospitalId);
            setRefreshKey((prev) => prev + 1);
          }}
          onHospitalListMutated={async () => {
            const hospitalData = await getAllHospitals("", 0, 1000);
            setHospitals(hospitalData.content || []);
          }}
        />
      );
      case "DEPARTMENTS": return <DepartmentsTab key={refreshKey} selectedHospitalId={selectedHospitalId} />;
      case "USERS": return <UsersTab key={refreshKey} selectedHospitalId={selectedHospitalId} />;
      case "SETTINGS": return <SettingsTab key={refreshKey} sessionUser={sessionUser} onSessionUpdate={(updated) => setSessionUser(updated)} />;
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

        <FloatingChatWidget bottomOffset={82} />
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
    paddingBottom: 12,
    marginBottom: '4%',
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.7)",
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
