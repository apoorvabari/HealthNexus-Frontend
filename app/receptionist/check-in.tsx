import React, { useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import CustomInput from "../../src/components/inputs/CustomInput";
import PrimaryButton from "../../src/components/buttons/PrimaryButton";
import { checkInPatient } from "../../src/services/QueueService";
import { getSelectedHospitalId } from "../../src/storage/AuthStorage";

export default function ReceptionistCheckInScreen() {
  const router = useRouter();
  const [appointmentId, setAppointmentId] = useState("");
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCheckIn = async () => {
    if (!appointmentId.trim() && (!patientId.trim() || !doctorId.trim())) {
      Toast.show({
        type: "error",
        text1: "Check-In Required",
        text2: "Provide either Appointment ID or both Patient ID & Doctor ID.",
      });
      return;
    }

    try {
      setLoading(true);
      const hospitalId = await getSelectedHospitalId();
      await checkInPatient({
        appointmentId: appointmentId.trim() || undefined,
        patientId: patientId.trim() || undefined,
        doctorId: doctorId.trim() || undefined,
        hospitalId: hospitalId || undefined,
      });

      Toast.show({
        type: "success",
        text1: "Check-In Successful",
        text2: "Patient has been checked in and added to the queue.",
      });
      setAppointmentId("");
      setPatientId("");
      setDoctorId("");
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Check-In Failed",
        text2: err?.response?.data?.message || err?.message || "Failed to check in patient.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Patient Front Desk Check-In</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Instant Queue Check-In</Text>
          <Text style={styles.cardSubtitle}>
            Enter appointment ID or patient details to generate queue token.
          </Text>

          <CustomInput
            label="Appointment ID"
            placeholder="e.g. appt-12345"
            value={appointmentId}
            onChangeText={setAppointmentId}
          />

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR MANUAL ENTRY</Text>
            <View style={styles.dividerLine} />
          </View>

          <CustomInput
            label="Patient ID"
            placeholder="e.g. pat-987"
            value={patientId}
            onChangeText={setPatientId}
          />

          <CustomInput
            label="Doctor ID"
            placeholder="e.g. doc-456"
            value={doctorId}
            onChangeText={setDoctorId}
          />

          <PrimaryButton
            title="Check In & Issue Token"
            onPress={handleCheckIn}
            loading={loading}
            style={styles.submitBtn}
          />
        </View>
      </ScrollView>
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
  headerTitle: { fontSize: 17, fontWeight: "700", color: "#0F172A" },
  scrollContent: { padding: 16 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardTitle: { fontSize: 18, fontWeight: "700", color: "#0F172A" },
  cardSubtitle: { fontSize: 13, color: "#64748B", marginTop: 4, marginBottom: 16 },
  dividerRow: { flexDirection: "row", alignItems: "center", marginVertical: 12 },
  dividerLine: { flex: 1, height: 1, backgroundColor: "#E2E8F0" },
  dividerText: { fontSize: 11, fontWeight: "700", color: "#94A3B8", marginHorizontal: 8 },
  submitBtn: { marginTop: 16, backgroundColor: "#0284C7" },
});
