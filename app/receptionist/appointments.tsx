import React, { useState, useEffect } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import {
  getAppointmentsByReceptionist,
  AppointmentResponse,
} from "../../src/services/AppointmentService";

export default function ReceptionistAppointmentsScreen() {
  const router = useRouter();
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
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
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#0284C7" />
          <Text style={styles.loadingText}>Loading appointments...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAppointments}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="calendar-outline" size={48} color="#94A3B8" />
              <Text style={styles.emptyText}>No appointments found.</Text>
            </View>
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
                </View>
              </View>
            );
          }}
        />
      )}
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
  listContent: { padding: 16, gap: 12 },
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
});
