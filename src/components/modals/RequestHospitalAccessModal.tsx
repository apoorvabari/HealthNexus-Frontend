import React, { useState, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import CustomSelect from "../inputs/CustomSelect";
import { DoctorService } from "../../services/DoctorService";
import { getPublicHospitals, HospitalResponse } from "../../services/HospitalService";
import { getDepartmentsByHospital, DepartmentResponse } from "../../services/DepartmentService";

interface RequestHospitalAccessModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
  currentHospitalId?: string;
}

export default function RequestHospitalAccessModal({
  visible,
  onClose,
  onSubmitted,
  currentHospitalId,
}: RequestHospitalAccessModalProps) {
  const [hospitals, setHospitals] = useState<HospitalResponse[]>([]);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [loadingHospitals, setLoadingHospitals] = useState(false);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [selectedHospitalId, setSelectedHospitalId] = useState("");
  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (visible) {
      loadHospitals();
    } else {
      setSelectedHospitalId("");
      setSelectedDeptId("");
      setReason("");
      setDepartments([]);
    }
  }, [visible]);

  const loadHospitals = async () => {
    try {
      setLoadingHospitals(true);
      const res = await getPublicHospitals();
      // Filter out the hospital they are already in
      const filtered = res.filter(
        (h: HospitalResponse) => !currentHospitalId || String(h.id) !== String(currentHospitalId)
      );
      setHospitals(filtered as any);
    } catch {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Could not load hospital options",
      });
    } finally {
      setLoadingHospitals(false);
    }
  };

  const handleHospitalChange = async (hospId: string) => {
    setSelectedHospitalId(hospId);
    setSelectedDeptId("");
    if (!hospId) {
      setDepartments([]);
      return;
    }

    try {
      setLoadingDepts(true);
      const depts = await getDepartmentsByHospital(hospId);
      setDepartments(depts || []);
    } catch {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Could not load departments for selected hospital",
      });
    } finally {
      setLoadingDepts(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedHospitalId) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Please select a target hospital",
      });
      return;
    }
    if (!selectedDeptId) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Please select a target department",
      });
      return;
    }

    const trimmedReason = reason.trim();
    if (trimmedReason.length > 500) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Reason cannot exceed 500 characters",
      });
      return;
    }

    try {
      setSubmitting(true);
      await DoctorService.submitAffiliationRequest({
        hospitalId: selectedHospitalId,
        departmentId: selectedDeptId,
        reason: trimmedReason,
      });

      Toast.show({
        type: "success",
        text1: "Request Submitted",
        text2: "Your affiliation request was sent to the administrator for review.",
      });

      onClose();
      if (onSubmitted) {
        onSubmitted();
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Submission Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Could not submit affiliation request",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="business" size={22} color="#0284C7" />
              <Text style={styles.title}>Request Hospital Affiliation</Text>
            </View>
            <TouchableOpacity onPress={onClose} disabled={submitting}>
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            Request permission to consult or accept duties at another hospital branch in your network.
          </Text>

          {loadingHospitals ? (
            <View style={{ padding: 24, alignItems: "center" }}>
              <ActivityIndicator size="small" color="#0284C7" />
            </View>
          ) : (
            <>
              <CustomSelect
                label="Target Hospital *"
                placeholder="Select hospital..."
                value={selectedHospitalId}
                onValueChange={handleHospitalChange}
                options={hospitals.map((h) => ({
                  label: h.hospitalName || "Hospital",
                  value: String(h.id),
                }))}
              />

              <View style={{ marginTop: 12 }}>
                <CustomSelect
                  label="Target Department *"
                  placeholder={
                    loadingDepts
                      ? "Loading departments..."
                      : selectedHospitalId
                      ? "Select department..."
                      : "Select hospital first"
                  }
                  value={selectedDeptId}
                  onValueChange={setSelectedDeptId}
                  options={departments.map((d) => ({
                    label: d.departmentName || "Department",
                    value: String(d.id),
                  }))}
                  disabled={!selectedHospitalId || loadingDepts}
                />
              </View>

              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={styles.inputLabel}>Reason / Shift Schedule (Optional)</Text>
                  <Text style={{ fontSize: 11, color: reason.length > 500 ? "#EF4444" : "#94A3B8" }}>
                    {reason.length}/500
                  </Text>
                </View>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g., Visiting consultant for Tuesday evening shifts"
                  placeholderTextColor="#94A3B8"
                  value={reason}
                  onChangeText={setReason}
                  multiline
                  numberOfLines={3}
                  maxLength={500}
                />
              </View>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={onClose}
                  disabled={submitting}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
                  onPress={handleSubmit}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={styles.submitText}>Submit Request</Text>
                  )}
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    width: "100%",
    maxWidth: 480,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0F172A",
  },
  subtitle: {
    fontSize: 13,
    color: "#64748B",
    marginBottom: 16,
    lineHeight: 18,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 6,
  },
  textInput: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
    minHeight: 70,
    textAlignVertical: "top",
  },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 10,
    marginTop: 20,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  cancelText: {
    color: "#64748B",
    fontWeight: "600",
    fontSize: 14,
  },
  submitBtn: {
    backgroundColor: "#0284C7",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
  },
  submitText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },
});
