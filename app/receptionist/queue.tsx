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
import { getQueueByHospital, updateQueueStatus, QueueResponse } from "../../src/services/QueueService";
import { getSelectedHospitalId } from "../../src/storage/AuthStorage";

export default function ReceptionistQueueScreen() {
  const router = useRouter();
  const [queue, setQueue] = useState<QueueResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchQueue = async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const hospitalId = await getSelectedHospitalId();
      if (!hospitalId) {
        setQueue([]);
        return;
      }
      const data = await getQueueByHospital(hospitalId);
      setQueue(data || []);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error Loading Queue",
        text2: err?.response?.data?.message || err?.message || "Failed to load hospital queue.",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchQueue();
  }, []);

  const handleUpdateStatus = async (queueId: string, status: string) => {
    try {
      await updateQueueStatus(queueId, status);
      Toast.show({
        type: "success",
        text1: "Status Updated",
        text2: `Queue status changed to ${status}`,
      });
      fetchQueue(false);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Update Failed",
        text2: err?.response?.data?.message || err?.message || "Failed to update queue status.",
      });
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "WAITING":
        return { bg: "#FEF3C7", text: "#D97706" };
      case "IN_CONSULTATION":
        return { bg: "#DBEAFE", text: "#1D4ED8" };
      case "COMPLETED":
        return { bg: "#D1FAE5", text: "#047857" };
      case "SKIPPED":
      case "CANCELLED":
        return { bg: "#FEE2E2", text: "#DC2626" };
      default:
        return { bg: "#F1F5F9", text: "#475569" };
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Hospital Live Queue</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={() => fetchQueue()}>
          <Ionicons name="refresh" size={20} color="#0284C7" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#0284C7" />
          <Text style={styles.loadingText}>Loading queue...</Text>
        </View>
      ) : (
        <FlatList
          data={queue}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchQueue(false); }} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="list-outline" size={48} color="#94A3B8" />
              <Text style={styles.emptyText}>No active queue records found.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const currentStatus = item.queueStatus || item.status || "WAITING";
            const badge = getStatusBadge(currentStatus);
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.tokenBox}>
                    <Text style={styles.tokenLabel}>TOKEN</Text>
                    <Text style={styles.tokenNumber}>{item.tokenNumber || `#${item.queueNumber}`}</Text>
                  </View>
                  <View style={styles.infoCol}>
                    <Text style={styles.patientName}>{item.patientName || "Patient"}</Text>
                    <Text style={styles.doctorName}>Doctor: {item.doctorName || "N/A"}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.badgeText, { color: badge.text }]}>{currentStatus}</Text>
                  </View>
                </View>

                {currentStatus === "WAITING" && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={[styles.btn, styles.inConsultBtn]}
                      onPress={() => handleUpdateStatus(item.id, "IN_CONSULTATION")}
                    >
                      <Text style={styles.btnText}>Call In</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.btn, styles.completeBtn]}
                      onPress={() => handleUpdateStatus(item.id, "COMPLETED")}
                    >
                      <Text style={styles.btnText}>Complete</Text>
                    </TouchableOpacity>
                  </View>
                )}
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
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  tokenBox: {
    backgroundColor: "#0284C7",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
  },
  tokenLabel: { fontSize: 9, fontWeight: "700", color: "#E0F2FE" },
  tokenNumber: { fontSize: 16, fontWeight: "800", color: "#FFFFFF" },
  infoCol: { flex: 1 },
  patientName: { fontSize: 15, fontWeight: "700", color: "#0F172A" },
  doctorName: { fontSize: 13, color: "#64748B", marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 12, fontWeight: "600" },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#F1F5F9" },
  btn: { flex: 1, height: 36, borderRadius: 8, justifyContent: "center", alignItems: "center" },
  inConsultBtn: { backgroundColor: "#0284C7" },
  completeBtn: { backgroundColor: "#10B981" },
  btnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
});
