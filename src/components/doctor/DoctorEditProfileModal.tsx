import React from "react";
import { Modal, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { DepartmentResponse } from "../../services/DepartmentService";
import { DoctorResponse } from "../../services/DoctorService";
import CustomInput from "../inputs/CustomInput";
import PrimaryButton from "../buttons/PrimaryButton";
import DeleteProfileButton from "../buttons/DeleteProfileButton";
import { doctorHomeStyles as styles } from "./doctorHomeStyles";

interface DoctorEditProfileModalProps {
  visible: boolean;
  onClose: () => void;
  profile: DoctorResponse | null;
  editDepartments: DepartmentResponse[];
  editDepartmentId: string;
  setEditDepartmentId: (id: string) => void;
  openDropdown: "department" | "editDepartment" | null;
  setOpenDropdown: React.Dispatch<
    React.SetStateAction<"department" | "editDepartment" | null>
  >;
  editSpecialization: string;
  setEditSpecialization: (v: string) => void;
  editQualification: string;
  setEditQualification: (v: string) => void;
  editExperience: string;
  setEditExperience: (v: string) => void;
  editFee: string;
  setEditFee: (v: string) => void;
  editLicense: string;
  setEditLicense: (v: string) => void;
  savingEdit: boolean;
  onSaveEdit: () => void;
}

export default function DoctorEditProfileModal({
  visible,
  onClose,
  profile,
  editDepartments,
  editDepartmentId,
  setEditDepartmentId,
  openDropdown,
  setOpenDropdown,
  editSpecialization,
  setEditSpecialization,
  editQualification,
  setEditQualification,
  editExperience,
  setEditExperience,
  editFee,
  setEditFee,
  editLicense,
  setEditLicense,
  savingEdit,
  onSaveEdit,
}: DoctorEditProfileModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalBox}>
          <View style={styles.modalHeaderRow}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
              <Ionicons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{ marginBottom: 12 }}>
              <Text style={styles.fieldLabel}>Hospital</Text>
              <View style={styles.readOnlyFieldBox}>
                <Ionicons name="business-outline" size={18} color="#0284C7" />
                <Text style={styles.customDropdownText}>
                  {profile?.hospitalName || "Not Assigned"}
                </Text>
              </View>
            </View>
            <View style={{ marginBottom: 12 }}>
              <Text style={styles.fieldLabel}>Assigned Department</Text>
              <TouchableOpacity
                style={styles.customDropdownTrigger}
                onPress={() =>
                  setOpenDropdown((prev) =>
                    prev === "editDepartment" ? null : "editDepartment",
                  )
                }
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.customDropdownText,
                    !editDepartmentId && { color: "#64748B" },
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {editDepartments.find((d) => d.id === editDepartmentId)
                    ?.departmentName || "-- Select Assigned Department --"}
                </Text>
                <Ionicons
                  name={
                    openDropdown === "editDepartment"
                      ? "chevron-up"
                      : "chevron-down"
                  }
                  size={18}
                  color="#64748B"
                />
              </TouchableOpacity>
              {openDropdown === "editDepartment" && (
                <View style={styles.customDropdownList}>
                  <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }}>
                    {editDepartments.map((d) => {
                      const selected = editDepartmentId === d.id;
                      return (
                        <TouchableOpacity
                          key={d.id}
                          style={[
                            styles.customDropdownItem,
                            selected && styles.customDropdownItemSelected,
                          ]}
                          onPress={() => {
                            setEditDepartmentId(d.id);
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
                            <Ionicons
                              name="checkmark"
                              size={16}
                              color="#0284C7"
                            />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}
            </View>
            <CustomInput
              label="Specialization *"
              placeholder="e.g. Cardiologist"
              value={editSpecialization}
              onChangeText={setEditSpecialization}
              darkTheme={true}
            />
            <CustomInput
              label="Qualification"
              placeholder="e.g. MD, MBBS"
              value={editQualification}
              onChangeText={setEditQualification}
              darkTheme={true}
            />
            <CustomInput
              label="Experience (Years)"
              placeholder="e.g. 5"
              value={editExperience}
              onChangeText={setEditExperience}
              keyboardType="numeric"
              maxLength={2}
              darkTheme={true}
            />
            <CustomInput
              label="Consultation Fee"
              placeholder="e.g. 500"
              value={editFee}
              onChangeText={setEditFee}
              keyboardType="numeric"
              darkTheme={true}
            />
            <CustomInput
              label="License Number *"
              placeholder="Enter Medical License"
              value={editLicense}
              onChangeText={setEditLicense}
              maxLength={50}
              darkTheme={true}
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={onClose}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton
                title="Save Changes"
                onPress={onSaveEdit}
                loading={savingEdit}
                style={{ flex: 1, width: "auto", backgroundColor: "#38BDF8" }}
              />
            </View>
            <DeleteProfileButton onDeleted={onClose} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
