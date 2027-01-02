import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import CustomInput from "../../src/components/inputs/CustomInput";
import { getAllPatients, PatientResponse } from "../../src/services/PatientService";
import { PatientCardSkeleton } from "../../src/components/ui/Skeleton";
import EmptyState from "../../src/components/ui/EmptyState";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";

export default function ReceptionistPatientsScreen() {
  const router = useRouter();
  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPatients = async (query = "", showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const res = await getAllPatients();
      const all = Array.isArray(res) ? res : (res as any)?.content || [];
      const q = query.trim().toLowerCase();
      setPatients(
        q
          ? all.filter((p: any) =>
              `${p.accountName || ""} ${p.firstName || ""} ${p.lastName || ""} ${p.email || ""} ${p.phoneNumber || ""}`
                .toLowerCase()
                .includes(q),
            )
          : all,
      );
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error Loading Patients",
        text2: err?.response?.data?.message || err?.message || "Failed to load patient directory.",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchPatients(search);
  }, [search]);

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
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Patient Directory</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => router.push("/receptionist/register-patient")}
        >
          <Ionicons name="person-add" size={20} color="#0284C7" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <CustomInput
          placeholder="Search by patient name, code or email..."
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {loading ? (
        <LoadingIndicator
          message="Loading Patient Directory..."
          color="#0284C7"
          variant="all"
        />
      ) : (
        <FlatList
          data={patients}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPatients(search, false); }} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title="No Registered Patients Found"
              description={search.trim() ? "No patients matching your search criteria." : "Start by registering walk-in patients."}
              actionTitle="Register New Patient"
              onAction={() => router.push("/receptionist/register-patient")}
            />
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.avatar}>
                  <Ionicons name="person" size={20} color="#0284C7" />
                </View>
                <View style={styles.infoCol}>
                  <Text style={styles.name}>{item.accountName || item.fullName || (item.firstName ? `${item.firstName} ${item.lastName || ''}`.trim() : item.username) || "Patient"}</Text>
                  <Text style={styles.meta}>Code: {item.patientCode || item.id} • {item.bloodGroup || "N/A"}</Text>
                  {item.emergencyContactPhone ? (
                    <Text style={styles.meta}>Phone: {item.emergencyContactPhone}</Text>
                  ) : null}
                </View>
              </View>
            </View>
          )}
        />
      )}

      {/* Bottom Navigation */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/home' as any)} activeOpacity={0.8}>
          <Ionicons name="home-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/appointments' as any)} activeOpacity={0.8}>
          <Ionicons name="calendar-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>Appointments</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/patients' as any)} activeOpacity={0.8}>
          <Ionicons name="people" size={22} color="#7C3AED" />
          <Text style={[styles.navText, styles.activeNavText]}>Patients</Text>
          <View style={styles.activeTabIndicator} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/more' as any)} activeOpacity={0.8}>
          <Ionicons name="menu-outline" size={22} color="#64748B" />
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
  addBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#0F172A" },
  searchContainer: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: "#FFFFFF" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, fontSize: 14, color: "#64748B" },
  listContent: { padding: 16, paddingBottom: 100, gap: 10 },
  emptyContainer: { alignItems: "center", justifyContent: "center", paddingTop: 60 },
  emptyText: { marginTop: 12, fontSize: 14, color: "#64748B" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#E0F2FE",
    justifyContent: "center",
    alignItems: "center",
  },
  infoCol: { flex: 1 },
  name: { fontSize: 15, fontWeight: "700", color: "#0F172A" },
  meta: { fontSize: 12, color: "#64748B", marginTop: 2 },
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
    height: 60,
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
  navItem: { alignItems: "center", justifyContent: "center", flex: 1 },
  navText: { fontSize: 11, color: "#64748B", marginTop: 2, fontWeight: "600" },
  activeNavText: { color: "#7C3AED", fontWeight: "800" },
  activeTabIndicator: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: "#7C3AED", marginTop: 2 },
});
