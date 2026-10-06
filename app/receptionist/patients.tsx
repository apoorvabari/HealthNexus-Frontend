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
import CustomInput from "../../src/components/inputs/CustomInput";
import { getAllPatients, PatientResponse } from "../../src/services/PatientService";

export default function ReceptionistPatientsScreen() {
  const router = useRouter();
  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPatients = async (query = "", showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const res = await getAllPatients(query);
      setPatients(Array.isArray(res) ? res : (res as any)?.content || []);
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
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
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#0284C7" />
          <Text style={styles.loadingText}>Loading patients...</Text>
        </View>
      ) : (
        <FlatList
          data={patients}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPatients(search, false); }} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={48} color="#94A3B8" />
              <Text style={styles.emptyText}>No registered patients found.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.avatar}>
                  <Ionicons name="person" size={20} color="#0284C7" />
                </View>
                <View style={styles.infoCol}>
                  <Text style={styles.name}>{item.fullName || item.username || "Patient"}</Text>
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
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/home' as any)}>
          <Ionicons name="home-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/appointments' as any)}>
          <Ionicons name="calendar-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>Appointments</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/patients' as any)}>
          <Ionicons name="people" size={22} color="#0284C7" />
          <Text style={[styles.navText, styles.activeNavText]}>Patients</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/more' as any)}>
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
    height: 60,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  navItem: { alignItems: "center", justifyContent: "center", flex: 1 },
  navText: { fontSize: 10, color: "#64748B", marginTop: 2 },
  activeNavText: { color: "#0284C7", fontWeight: "700" },
});
