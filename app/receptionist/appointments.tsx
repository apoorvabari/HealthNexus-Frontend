import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import {
  getAppointmentsByReceptionist,
  AppointmentResponse,
} from "../../src/services/AppointmentService";
import { AppointmentCardSkeleton } from "../../src/components/ui/Skeleton";
import EmptyState from "../../src/components/ui/EmptyState";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";

export default function ReceptionistAppointmentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [appointments, setAppointments] = useState<AppointmentResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "SCHEDULED" | "COMPLETED" | "CANCELLED">("ALL");

  const fetchAppointments = async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const data = await getAppointmentsByReceptionist();
      setAppointments(data);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error Loading Appointments",
        text2: err?.response?.data?.message || err?.message || "Failed to fetch appointments.",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAppointments(false);
  };

  const filteredAppointments = appointments.filter((appt) => {
    if (filter === "ALL") return true;
    const currentStatus = appt.appointmentStatus || appt.status;
    return currentStatus === filter;
  });

  const getStatusColor = (status?: string) => {
    switch (status) {
      case "SCHEDULED":
      case "CHECKED_IN":
        return { bg: "#DBEAFE", text: "#1D4ED8" };
      case "COMPLETED":
        return { bg: "#D1FAE5", text: "#047857" };
      case "CANCELLED":
        return { bg: "#FEE2E2", text: "#DC2626" };
      default:
        return { bg: "#F3F4F6", text: "#374151" };
    }
  };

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
          <Ionicons name="arrow-back" size={24} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Receptionist Appointments</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={() => fetchAppointments()}>
          <Ionicons name="refresh" size={20} color="#0284C7" />
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterRow}>
        {(["ALL", "SCHEDULED", "COMPLETED", "CANCELLED"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.filterChip, filter === tab && styles.filterChipActive]}
            onPress={() => setFilter(tab)}
          >
            <Text style={[styles.filterChipText, filter === tab && styles.filterChipTextActive]}>
              {tab.charAt(0) + tab.slice(1).toLowerCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <LoadingIndicator
          message="Loading Receptionist Appointments..."
          color="#0284C7"
          variant="all"
        />
      ) : (
        <FlatList
          data={filteredAppointments}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon="calendar-outline"
              title="No Appointments Found"
              description={filter !== "ALL" ? `No appointments matching "${filter}" status.` : "No patient appointments have been scheduled yet."}
            />
          }
          renderItem={({ item }) => {
            const currentStatus = item.appointmentStatus || item.status;
            const badge = getStatusColor(currentStatus);
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.patientRow}>
                    <Ionicons name="person-circle-outline" size={24} color="#0284C7" />
                    <Text style={styles.patientName}>{item.patientName || "Patient"}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.badgeText, { color: badge.text }]}>{currentStatus || "N/A"}</Text>
                  </View>
                </View>

                <View style={styles.cardBody}>
                  <Text style={styles.infoText}>
                    <Text style={styles.infoLabel}>Doctor: </Text>
                    {item.doctorName || "N/A"}
                  </Text>
                  <Text style={styles.infoText}>
                    <Text style={styles.infoLabel}>Date & Time: </Text>
                    {item.appointmentDate} • {item.appointmentTime}
                  </Text>
                  {item.remarks || item.reasonForVisit ? (
                    <Text style={styles.infoText}>
                      <Text style={styles.infoLabel}>Reason: </Text>
                      {item.remarks || item.reasonForVisit}
                    </Text>
                  ) : null}

                  {currentStatus === "SCHEDULED" && (
                    <TouchableOpacity
                      style={styles.checkInActionBtn}
                      onPress={() => router.push({ pathname: "/receptionist/check-in", params: { appointmentId: item.id } })}
                    >
                      <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.checkInActionText}>Check In Patient</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Fixed Bottom Navigation Bar matching Home and Patients */}
      <View style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, 4), height: 60 + Math.max(insets.bottom, 0) }]}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/home' as any)} activeOpacity={0.8}>
          <Ionicons name="home-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/appointments' as any)} activeOpacity={0.8}>
          <Ionicons name="calendar" size={22} color="#7C3AED" />
          <Text style={[styles.navText, styles.activeNavText]}>Appointments</Text>
          <View style={styles.activeTabIndicator} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/patients' as any)} activeOpacity={0.8}>
          <Ionicons name="people-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>Patients</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/more' as any)} activeOpacity={0.8}>
          <Ionicons name="menu" size={22} color="#64748B" />
          <Text style={styles.navText}>More</Text>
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
  refreshBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#0F172A" },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: "#FFFFFF",
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
  },
  filterChipActive: { backgroundColor: "#0284C7" },
  filterChipText: { fontSize: 13, fontWeight: "600", color: "#64748B" },
  filterChipTextActive: { color: "#FFFFFF" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, fontSize: 14, color: "#64748B" },
  listContent: { padding: 16, paddingBottom: 90, gap: 12 },
  emptyContainer: { alignItems: "center", justifyContent: "center", paddingTop: 60 },
  emptyText: { marginTop: 12, fontSize: 14, color: "#64748B" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  patientRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  patientName: { fontSize: 16, fontWeight: "700", color: "#0F172A" },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 12, fontWeight: "600" },
  cardBody: { gap: 4 },
  infoText: { fontSize: 14, color: "#334155" },
  infoLabel: { fontWeight: "600", color: "#64748B" },
  checkInActionBtn: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7C3AED",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
    alignSelf: "flex-start",
  },
  checkInActionText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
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
  navItem: { alignItems: "center", justifyContent: "center", flex: 1, paddingVertical: 4 },
  navText: { fontSize: 11, color: "#64748B", marginTop: 2, fontWeight: "600" },
  activeNavText: { color: "#7C3AED", fontWeight: "800" },
  activeTabIndicator: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: "#7C3AED", marginTop: 2 },
});
