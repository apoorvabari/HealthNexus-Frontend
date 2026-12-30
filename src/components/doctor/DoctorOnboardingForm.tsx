import React from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { DepartmentResponse } from "../../services/DepartmentService";
import { DoctorResponse } from "../../services/DoctorService";
import CustomInput from "../inputs/CustomInput";
import PrimaryButton from "../buttons/PrimaryButton";
import { doctorHomeStyles as styles } from "./doctorHomeStyles";

interface DoctorOnboardingFormProps {
  profile: DoctorResponse | null;
  departments: DepartmentResponse[];
  selectedHospitalId: string;
  selectedDepartmentId: string;
  setSelectedDepartmentId: (id: string) => void;
  openDropdown: "department" | "editDepartment" | null;
  setOpenDropdown: React.Dispatch<
    React.SetStateAction<"department" | "editDepartment" | null>
  >;
  specialization: string;
  setSpecialization: (v: string) => void;
  qualification: string;
  setQualification: (v: string) => void;
  experience: string;
  setExperience: (v: string) => void;
  consultationFee: string;
  setConsultationFee: (v: string) => void;
  licenseNumber: string;
  setLicenseNumber: (v: string) => void;
  savingProfile: boolean;
  onSaveProfile: () => void;
  onRefresh: () => void;
}

export default function DoctorOnboardingForm({
  profile,
  departments,
  selectedHospitalId,
  selectedDepartmentId,
  setSelectedDepartmentId,
  openDropdown,
  setOpenDropdown,
  specialization,
  setSpecialization,
  qualification,
  setQualification,
  experience,
  setExperience,
  consultationFee,
  setConsultationFee,
  licenseNumber,
  setLicenseNumber,
  savingProfile,
  onSaveProfile,
  onRefresh,
}: DoctorOnboardingFormProps) {
  const hasAssignment = Boolean(selectedHospitalId && departments.length > 0);
  const hasSavedDraft = Boolean(
    profile?.specialization?.trim() || profile?.licenseNumber?.trim(),
  );

  return (
    <View style={styles.formCard}>
      <Text style={styles.sectionTitle}>
        {hasAssignment
          ? "Submit Profile for Approval"
          : "Complete Your Professional Details"}
      </Text>
      <Text style={[styles.emptyText, { marginBottom: 12 }]}>
        {hasAssignment
          ? "Your hospital and department have been assigned by Admin. Review your details, choose your primary department, and submit for approval."
          : "You can save your professional details now as a draft. Once Admin assigns your hospital and department(s), refresh and submit for approval."}
      </Text>

      <View
        style={{
          backgroundColor: "#F8FAFC",
          borderColor: "#CBD5E1",
          borderWidth: 1,
          borderRadius: 12,
          padding: 12,
          marginBottom: 14,
          gap: 4,
        }}
      >
        <Text style={{ fontSize: 12, fontWeight: "700", color: "#0F172A" }}>
          Onboarding Steps
        </Text>
        <Text style={{ fontSize: 12, color: "#475569", lineHeight: 18 }}>
          1. Save your professional details {hasSavedDraft ? "✓" : "(Start here)"}{"\n"}
          2. Admin verifies &amp; approves your credentials{" "}
          {profile?.verificationStatus === "APPROVED" ? "✓" : "(Pending)"}{"\n"}
          3. Admin assigns your hospital &amp; department(s){" "}
          {hasAssignment ? "✓" : "(After verification)"}
        </Text>
      </View>

      {hasSavedDraft && !hasAssignment && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            backgroundColor: "#DCFCE7",
            borderColor: "#86EFAC",
            borderWidth: 1,
            borderRadius: 10,
            padding: 10,
            marginBottom: 14,
          }}
        >
          <Ionicons name="checkmark-circle" size={18} color="#15803D" />
          <Text style={{ flex: 1, fontSize: 12, color: "#166534", fontWeight: "600" }}>
            Draft saved. You can update these details anytime while waiting for
            Admin hospital &amp; department assignment.
          </Text>
        </View>
      )}

      <View style={{ marginBottom: 16 }}>
        <Text style={styles.fieldLabel}>Assigned Hospital</Text>
        <View style={styles.readOnlyFieldBox}>
          <Ionicons name="business-outline" size={18} color="#0284C7" />
          <Text
            style={[
              styles.customDropdownText,
              !profile?.hospitalName && { color: "#64748B" },
            ]}
          >
            {profile?.hospitalName || "Pending hospital assignment by Admin"}
          </Text>
        </View>
      </View>

      {departments.length === 0 ? (
        <View style={styles.pendingAssignmentCard}>
          <Ionicons name="alert-circle" size={22} color="#B45309" />
          <View style={{ flex: 1 }}>
            <Text style={styles.pendingAssignmentTitle}>
              Hospital &amp; Department Assignment Pending
            </Text>
            <Text style={styles.pendingAssignmentText}>
              You can save your professional details below right now. Ask your
              Hospital Admin to assign your hospital and department(s) from the
              Doctors tab, then tap Refresh to submit for approval.
            </Text>
            <TouchableOpacity
              onPress={onRefresh}
              style={styles.refreshAssignmentBtn}
              activeOpacity={0.8}
            >
              <Ionicons name="refresh" size={15} color="#0284C7" />
              <Text style={styles.refreshAssignmentBtnText}>
                Refresh Assignment Status
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={{ marginBottom: 16 }}>
          <Text style={styles.fieldLabel}>Primary Assigned Department *</Text>
          <TouchableOpacity
            style={styles.customDropdownTrigger}
            onPress={() =>
              setOpenDropdown((prev) =>
                prev === "department" ? null : "department",
              )
            }
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.customDropdownText,
                !selectedDepartmentId && { color: "#64748B" },
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {departments.find((d) => d.id === selectedDepartmentId)
                ?.departmentName || "-- Select Assigned Department --"}
            </Text>
            <Ionicons
              name={
                openDropdown === "department" ? "chevron-up" : "chevron-down"
              }
              size={18}
              color="#64748B"
            />
          </TouchableOpacity>
          {openDropdown === "department" && (
            <View style={styles.customDropdownList}>
              <ScrollView nestedScrollEnabled style={{ maxHeight: 200 }}>
                {departments.map((d) => {
                  const selected = selectedDepartmentId === d.id;
                  return (
                    <TouchableOpacity
                      key={d.id}
                      style={[
                        styles.customDropdownItem,
                        selected && styles.customDropdownItemSelected,
                      ]}
                      onPress={() => {
                        setSelectedDepartmentId(d.id);
                        setOpenDropdown(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.customDropdownItemText,
                          selected && styles.customDropdownItemTextSelected,
                        ]}
                      >
                        {d.departmentName}
                      </Text>
                      {selected && (
                        <Ionicons name="checkmark" size={16} color="#0284C7" />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>
      )}

      <CustomInput
        label="Specialization *"
        placeholder="e.g. Cardiologist"
        value={specialization}
        onChangeText={setSpecialization}
        darkTheme={true}
      />
      <CustomInput
        label="Qualification *"
        placeholder="e.g. MD, MBBS"
        value={qualification}
        onChangeText={setQualification}
        darkTheme={true}
      />
      <CustomInput
        label="Experience (Years) *"
        placeholder="e.g. 5"
        value={experience}
        onChangeText={setExperience}
        keyboardType="numeric"
        maxLength={2}
        darkTheme={true}
      />
      <CustomInput
        label="Consultation Fee *"
        placeholder="e.g. 500"
        value={consultationFee}
        onChangeText={setConsultationFee}
        keyboardType="numeric"
        darkTheme={true}
      />
      <CustomInput
        label="License Number *"
        placeholder="e.g. MCI2024899"
        value={licenseNumber}
        onChangeText={(text) =>
          setLicenseNumber(text.replace(/[^A-Za-z0-9]/g, "").slice(0, 10))
        }
        maxLength={10}
        darkTheme={true}
      />
      <PrimaryButton
        title={
          hasAssignment
            ? "Submit Profile for Approval"
            : hasSavedDraft
              ? "Update Saved Professional Details"
              : "Save Professional Details"
        }
        onPress={onSaveProfile}
        loading={savingProfile}
        disabled={savingProfile}
        style={{
          marginTop: 20,
          backgroundColor: hasAssignment ? "#0284C7" : "#38BDF8",
        }}
      />
    </View>
  );
}
