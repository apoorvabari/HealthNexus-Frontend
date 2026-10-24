import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
} from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import CustomInput from "../../src/components/inputs/CustomInput";
import PrimaryButton from "../../src/components/buttons/PrimaryButton";
import { checkInPatient } from "../../src/services/QueueService";
import { getSelectedHospitalId } from "../../src/storage/AuthStorage";

export default function ReceptionistCheckInScreen() {
  const router = useRouter();
  const { appointmentId: paramAppointmentId } = useLocalSearchParams<{ appointmentId?: string }>();
  const [appointmentId, setAppointmentId] = useState(paramAppointmentId ? String(paramAppointmentId) : "");
  const [appointmentIdError, setAppointmentIdError] = useState("");
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    if (paramAppointmentId) {
      setAppointmentId(String(paramAppointmentId));
    }
  }, [paramAppointmentId]);

  const handleCheckIn = async () => {
    setAppointmentIdError("");
    const trimmedApptId = appointmentId.trim();
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!trimmedApptId) {
      setAppointmentIdError("Appointment ID is required.");
      Toast.show({
        type: "error",
        text1: "Appointment ID Required",
        text2: "Please enter a valid Appointment ID UUID.",
      });
      return;
    }

    if (!uuidRegex.test(trimmedApptId)) {
      setAppointmentIdError("Must be a valid UUID format (e.g. 123e4567-e89b-12d3-a456-426614174000).");
      Toast.show({
        type: "error",
        text1: "Invalid Appointment ID",
        text2: "Appointment ID must be a valid UUID (e.g. 123e4567-e89b-12d3-a456-426614174000).",
      });
      return;
    }

    try {
      setLoading(true);
      await checkInPatient({
        appointmentId: trimmedApptId,
      });

      Toast.show({
        type: "success",
        text1: "Check-In Successful",
        text2: "Patient has been checked in and added to the queue.",
      });
      setAppointmentId("");
      setAppointmentIdError("");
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
            label="Appointment ID (UUID) *"
            placeholder="e.g. 123e4567-e89b-12d3-a456-426614174000"
            value={appointmentId}
            onChangeText={(text) => {
              setAppointmentId(text);
              if (appointmentIdError) setAppointmentIdError("");
            }}
            error={appointmentIdError}
          />

          <PrimaryButton
            title="Check In & Issue Token"
            onPress={handleCheckIn}
            loading={loading}
            style={styles.submitBtn}
          />
        </View>
      </ScrollView>

      <Modal visible={loading} transparent animationType="fade">
        <LoadingIndicator
          message="Checking In Patient & Generating Token..."
          color="#0284C7"
          fullScreen
          variant="all"
        />
      </Modal>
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
