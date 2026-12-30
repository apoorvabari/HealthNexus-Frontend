import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";

import { AdminTheme, getStatusStyle } from "../../constants/adminTheme";

import {
  DoctorVerificationStatus,
  updateDoctorStatus,
  updateDoctorVerification,
  assignDoctorDepartments,
  toggleDoctorBlock,
  unassignDoctorFromHospital,
  DoctorStatus,
} from "../../services/AdminService";

import { DoctorResponse, getAllDoctors } from "../../services/DoctorService";
import { getAllHospitals, HospitalResponse } from "../../services/HospitalService";
import {
  getDepartmentsByHospital,
  DepartmentResponse,
} from "../../services/DepartmentService";

import PrimaryButton from "../buttons/PrimaryButton";
import PaginationControls from "../ui/PaginationControls";
import SearchBar from "../ui/SearchBar";

export type DoctorFilterKey =
  | "NEEDS_VERIFICATION"
  | "NEEDS_ASSIGNMENT"
  | "APPROVED"
  | "ALL";

interface DoctorsTabProps {
  initialFilter?: DoctorFilterKey;
  initialSearch?: string;
  hospitals?: { id: string; hospitalName: string }[];
  activeHospitalId?: string;
  onSelectHospital?: (hospitalId: string) => void;
}

export default function DoctorsTab({
  initialFilter,
  initialSearch,
  hospitals = [],
  activeHospitalId,
  onSelectHospital,
}: DoctorsTabProps = {}) {
  const [hospitalMenuOpen, setHospitalMenuOpen] = useState(false);
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [searchQuery, setSearchQuery] = useState(initialSearch || "");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [selectedDoctor, setSelectedDoctor] = useState<DoctorResponse | null>(
    null,
  );

  const [showModal, setShowModal] = useState(false);

  const [step, setStep] = useState(1);

  const [verifyLicense, setVerifyLicense] = useState(false);
  const [verifyDegree, setVerifyDegree] = useState(false);
  const [verifySpecialization, setVerifySpecialization] = useState(false);

  const [verificationStatus, setVerificationStatus] =
    useState<DoctorVerificationStatus>("PENDING");

  const [verificationRemarks, setVerificationRemarks] = useState("");

  const [saving, setSaving] = useState(false);

  const [showRejectLicense, setShowRejectLicense] = useState(false);
  const [rejectLicenseRemarks, setRejectLicenseRemarks] = useState("");
  const [rejectingLicense, setRejectingLicense] = useState(false);

  const [doctorFilter, setDoctorFilter] = useState<DoctorFilterKey>(
    initialFilter || "ALL",
  );

  // Assign Department(s) Modal State
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignDoctorTarget, setAssignDoctorTarget] =
    useState<DoctorResponse | null>(null);
  const [assignHospitals, setAssignHospitals] = useState<HospitalResponse[]>([]);
  const [selectedHospitalIds, setSelectedHospitalIds] = useState<string[]>([]);
  const [hospitalDepartmentsMap, setHospitalDepartmentsMap] = useState<
    Record<string, DepartmentResponse[]>
  >({});
  const [selectedDeptsByHospital, setSelectedDeptsByHospital] = useState<
    Record<string, string[]>
  >({});
  const [loadingAssignDepts, setLoadingAssignDepts] = useState(false);
  const [assigning, setAssigning] = useState(false);

  // Block / Unblock confirmation state
  const [blockTarget, setBlockTarget] = useState<DoctorResponse | null>(null);
  const [blocking, setBlocking] = useState(false);

  const handleConfirmBlockToggle = async () => {
    if (!blockTarget) return;
    const block = !blockTarget.accountBlocked;
    try {
      setBlocking(true);
      await toggleDoctorBlock(blockTarget.id, block);
      Toast.show({
        type: "success",
        text1: block ? "Doctor Blocked" : "Doctor Unblocked",
        text2: block
          ? "Verification and hospital/department assignments were removed."
          : "Doctor must now be re-verified and re-assigned.",
      });
      setBlockTarget(null);
      await fetchDoctors(searchQuery, page);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: block ? "Block Failed" : "Unblock Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to update doctor block status.",
      });
    } finally {
      setBlocking(false);
    }
  };

  /*
   * ---------------------------------------------------------
   * FETCH DOCTORS
   * ---------------------------------------------------------
   */

  useEffect(() => {
    fetchDoctors(searchQuery, page);
  }, [page]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (page === 0) {
        fetchDoctors(searchQuery, 0);
      } else {
        setPage(0);
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const fetchDoctors = async (search = "", pageNum = 0) => {
    try {
      setLoading(true);
      setError(false);
      const data = await getAllDoctors(search, pageNum, 50);

      setDoctors(data.content);
      setTotalPages(data.totalPages);
      setTotalElements(data.totalElements);
    } catch (err: any) {
      console.log("Error fetching doctors", err);
      setError(true);

      Toast.show({
        type: "error",
        text1: "Failed to Load Doctors",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to fetch doctors.",
      });
    } finally {
      setLoading(false);
    }
  };

  const hasAssignedDepartment = (doctor: DoctorResponse) =>
    Boolean(
      doctor.hospitalId &&
        (doctor.departmentId ||
          (doctor.assignedDepartments &&
            doctor.assignedDepartments.length > 0)),
    );

  const isDoctorProfileIncomplete = (doctor: DoctorResponse) =>
    doctor.profileCompleted === false ||
    doctor.onboardingStatus === "PROFILE_INCOMPLETE";

  const hasProfessionalDetails = (doctor: DoctorResponse) =>
    Boolean(
      doctor.profileCompleted === true ||
        (doctor.specialization?.trim() && doctor.licenseNumber?.trim()),
    );

  const getOnboardingStepInfo = (doctor: DoctorResponse) => {
    const hasDept = hasAssignedDepartment(doctor);
    const hasDetails = hasProfessionalDetails(doctor);

    if (doctor.accountBlocked) {
      return {
        stepLabel: "Blocked • Verification & Assignments Removed",
        bg: "#FEE2E2",
        color: "#B91C1C",
        icon: "ban-outline" as const,
      };
    }
    if (doctor.verificationStatus === "REJECTED") {
      return {
        stepLabel: "Verification Rejected • Review or Re-verify",
        bg: "#FEE2E2",
        color: "#B91C1C",
        icon: "close-circle-outline" as const,
      };
    }
    if (doctor.verificationStatus !== "APPROVED") {
      if (!hasDetails) {
        return {
          stepLabel: "Step 1 of 3 • Awaiting Doctor Professional Details",
          bg: "#FEF3C7",
          color: "#B45309",
          icon: "time-outline" as const,
        };
      }
      return {
        stepLabel: "Step 2 of 3 • Action Needed: Verify & Approve Doctor",
        bg: "#ECFDF5",
        color: "#047857",
        icon: "shield-checkmark-outline" as const,
      };
    }
    if (!hasDept) {
      return {
        stepLabel: "Step 3 of 3 • Verified! Now Assign Hospital & Dept",
        bg: "#EFF6FF",
        color: "#1D4ED8",
        icon: "git-network-outline" as const,
      };
    }
    return {
      stepLabel: "Verified, Assigned & Active",
      bg: "#DCFCE7",
      color: "#15803D",
      icon: "checkmark-circle-outline" as const,
    };
  };

  /*
   * ---------------------------------------------------------
   * OPEN VERIFICATION MODAL
   * ---------------------------------------------------------
   */

  const openVerifyModal = (doctor: DoctorResponse) => {
    if (!hasProfessionalDetails(doctor)) {
      Toast.show({
        type: "error",
        text1: "Professional Details Required",
        text2:
          "The doctor must save their specialization and medical license details before verification.",
      });
      return;
    }

    setSelectedDoctor(doctor);

    setStep(1);

    setVerifyLicense(doctor.licenseVerified ?? false);

    setVerifyDegree(doctor.degreeVerified ?? false);

    setVerifySpecialization(doctor.specializationVerified ?? false);

    setVerificationStatus(doctor.verificationStatus || "PENDING");

    setVerificationRemarks(doctor.verificationRemarks || "");

    setShowRejectLicense(false);
    setRejectLicenseRemarks("");

    setShowModal(true);
  };

  /*
   * ---------------------------------------------------------
   * VERIFICATION STEPS
   * ---------------------------------------------------------
   */

  const handleNextStep = () => {
    if (step === 1 && !verifyLicense) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Please verify the license to proceed.",
      });

      return;
    }

    if (step === 2 && !verifyDegree) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Please verify the degree to proceed.",
      });

      return;
    }

    if (step === 3 && !verifySpecialization) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Please verify specialization to proceed.",
      });

      return;
    }

    setStep(step + 1);
  };

  /*
   * ---------------------------------------------------------
   * UPDATE VERIFICATION
   * ---------------------------------------------------------
   */

  const handleUpdateVerification = async () => {
    if (!selectedDoctor) {
      return;
    }

    if (verificationStatus === "APPROVED") {
      if (
        !selectedDoctor.specialization?.trim() ||
        !selectedDoctor.licenseNumber?.trim()
      ) {
        Toast.show({
          type: "error",
          text1: "Cannot Approve Doctor",
          text2:
            "Doctor must save specialization and medical license details before approval.",
        });
        return;
      }

      if (!verifyLicense || !verifyDegree || !verifySpecialization) {
        Toast.show({
          type: "error",
          text1: "Cannot Approve Doctor",
          text2: "License, degree and specialization must all be verified.",
        });

        return;
      }
    }

    if (verificationStatus === "REJECTED") {
      if (!verificationRemarks.trim()) {
        Toast.show({
          type: "error",
          text1: "Rejection Reason Required",
          text2: "Please provide a reason for rejecting the doctor.",
        });

        return;
      }
    }

    try {
      setSaving(true);

      await updateDoctorVerification(selectedDoctor.id, {
        verificationStatus,
        licenseVerified: verifyLicense,
        degreeVerified: verifyDegree,
        specializationVerified: verifySpecialization,
        verificationRemarks: verificationRemarks.trim() || undefined,
      });

      Toast.show({
        type: "success",
        text1: "Verification Updated",
        text2:
          verificationStatus === "APPROVED"
            ? "Doctor approved successfully."
            : verificationStatus === "REJECTED"
              ? "Doctor rejected successfully."
              : "Verification progress saved.",
      });

      setShowModal(false);

      await fetchDoctors(searchQuery, page);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Verification Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to update doctor verification.",
      });
    } finally {
      setSaving(false);
    }
  };

  /*
   * ---------------------------------------------------------
   * UPDATE DOCTOR STATUS
   * ---------------------------------------------------------
   */

  const handleDoctorStatus = async (
    doctor: DoctorResponse,
    status: DoctorStatus,
  ) => {
    try {
      setSaving(true);

      await updateDoctorStatus(doctor.id, {
        status,
      });

      Toast.show({
        type: "success",
        text1: "Doctor Status Updated",
        text2: `Doctor status changed to ${status}.`,
      });

      setSelectedDoctor(
        selectedDoctor?.id === doctor.id
          ? {
              ...selectedDoctor,
              status,
            }
          : selectedDoctor,
      );

      await fetchDoctors(searchQuery, page);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Status Update Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to update doctor status.",
      });
    } finally {
      setSaving(false);
    }
  };

  /*
   * ---------------------------------------------------------
   * STATUS COLOR
   * ---------------------------------------------------------
   */

  const getDoctorStatusStyle = (status?: DoctorStatus) => {
    switch (status) {
      case "ACTIVE":
        return {
          backgroundColor: "rgba(16,185,129,0.12)",
          color: AdminTheme.success,
        };

      case "INACTIVE":
        return {
          backgroundColor: "rgba(100,116,139,0.12)",
          color: AdminTheme.textSecondary,
        };

      case "SUSPENDED":
        return {
          backgroundColor: "rgba(239,68,68,0.12)",
          color: AdminTheme.danger,
        };

      default:
        return {
          backgroundColor: "rgba(100,116,139,0.12)",
          color: AdminTheme.textSecondary,
        };
    }
  };

  const formatRegistrationDate = (dateStr?: string) => {
    if (!dateStr) return "N/A";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  /** Hospitals the doctor is currently assigned to, with their departments. */
  const getAssignedHospitals = (doctor: DoctorResponse) => {
    const map = new Map<string, { id: string; name: string; depts: string[] }>();
    for (const d of doctor.assignedDepartments || []) {
      const hid = d.hospitalId || doctor.hospitalId;
      if (!hid) continue;
      const entry = map.get(hid) || {
        id: hid,
        name:
          d.hospitalName ||
          (hid === doctor.hospitalId ? doctor.hospitalName : undefined) ||
          "Hospital",
        depts: [],
      };
      entry.depts.push(d.departmentName);
      map.set(hid, entry);
    }
    return Array.from(map.values());
  };

  const getAssignedHospitalIds = (doctor: DoctorResponse) =>
    getAssignedHospitals(doctor).map((h) => h.id);

  const [unassigningKey, setUnassigningKey] = useState<string | null>(null);

  const handleUnassignHospital = async (
    doctor: DoctorResponse,
    hospitalId: string,
    hospitalName: string,
  ) => {
    try {
      setUnassigningKey(`${doctor.id}:${hospitalId}`);
      const updated = await unassignDoctorFromHospital(doctor.id, hospitalId);
      Toast.show({
        type: "success",
        text1: "Doctor Unassigned",
        text2: `Removed from ${hospitalName}.`,
      });
      if (assignDoctorTarget?.id === doctor.id) {
        setAssignDoctorTarget(updated);
        setSelectedHospitalIds((prev) => prev.filter((id) => id !== hospitalId));
        setSelectedDeptsByHospital((prev) => {
          const next = { ...prev };
          delete next[hospitalId];
          return next;
        });
      }
      await fetchDoctors(searchQuery, page);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Unassign Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Could not unassign the doctor.",
      });
    } finally {
      setUnassigningKey(null);
    }
  };

  const openAssignModal = async (doctor: DoctorResponse) => {
    if (doctor.verificationStatus !== "APPROVED") {
      Toast.show({
        type: "error",
        text1: "Verify Doctor First",
        text2:
          "Please verify and approve the doctor's credentials before assigning hospital and department(s).",
      });
      return;
    }
    setAssignDoctorTarget(doctor);
    setSelectedHospitalIds([]);
    setHospitalDepartmentsMap({});
    setSelectedDeptsByHospital({});
    setShowAssignModal(true);
    try {
      setLoadingAssignDepts(true);
      const hospData = await getAllHospitals("", 0, 50);
      const list = hospData.content || [];
      setAssignHospitals(list);

      // Preselect every hospital the doctor is currently assigned to
      const currentIds = getAssignedHospitalIds(doctor);
      const targetIds =
        currentIds.length > 0 ? currentIds : list.length > 0 ? [list[0].id] : [];
      setSelectedHospitalIds(targetIds);

      const deptMap: Record<string, DepartmentResponse[]> = {};
      const selMap: Record<string, string[]> = {};
      for (const hid of targetIds) {
        const depts = await getDepartmentsByHospital(hid);
        deptMap[hid] = depts;
        const activeIds = new Set(depts.map((d) => d.id));
        selMap[hid] = (doctor.assignedDepartments || [])
          .filter((d) => (d.hospitalId || doctor.hospitalId) === hid)
          .map((d) => d.id)
          .filter((id) => activeIds.has(id));
      }
      setHospitalDepartmentsMap(deptMap);
      setSelectedDeptsByHospital(selMap);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2:
          err?.response?.data?.message ||
          "Failed to load hospitals or departments.",
      });
    } finally {
      setLoadingAssignDepts(false);
    }
  };

  const toggleHospitalSelection = async (hospitalId: string) => {
    const isSelected = selectedHospitalIds.includes(hospitalId);
    if (isSelected) {
      setSelectedHospitalIds((prev) => prev.filter((id) => id !== hospitalId));
      return;
    }
    setSelectedHospitalIds((prev) => [...prev, hospitalId]);
    if (!hospitalDepartmentsMap[hospitalId]) {
      try {
        setLoadingAssignDepts(true);
        const depts = await getDepartmentsByHospital(hospitalId);
        setHospitalDepartmentsMap((prev) => ({ ...prev, [hospitalId]: depts }));
        if (assignDoctorTarget?.hospitalId === hospitalId) {
          const activeIds = new Set(depts.map((d) => d.id));
          const preselected = (
            assignDoctorTarget.assignedDepartments
              ?.filter((d) => !d.hospitalId || d.hospitalId === hospitalId)
              .map((d) => d.id) ||
            (assignDoctorTarget.departmentId
              ? [assignDoctorTarget.departmentId]
              : [])
          ).filter((id) => activeIds.has(id));
          setSelectedDeptsByHospital((prev) => ({
            ...prev,
            [hospitalId]: preselected,
          }));
        }
      } catch (err: any) {
        Toast.show({
          type: "error",
          text1: "Error",
          text2:
            err?.response?.data?.message ||
            "Failed to load departments for the selected hospital.",
        });
      } finally {
        setLoadingAssignDepts(false);
      }
    }
  };

  const toggleDepartmentForHospital = (hospitalId: string, deptId: string) => {
    setSelectedDeptsByHospital((prev) => {
      const current = prev[hospitalId] || [];
      const updated = current.includes(deptId)
        ? current.filter((id) => id !== deptId)
        : [...current, deptId];
      return { ...prev, [hospitalId]: updated };
    });
  };

  const handleSaveAssignedDepartments = async () => {
    if (!assignDoctorTarget) return;
    const previouslyAssigned = getAssignedHospitalIds(assignDoctorTarget);
    const toRemove = previouslyAssigned.filter(
      (id) => !selectedHospitalIds.includes(id),
    );
    if (selectedHospitalIds.length === 0 && toRemove.length === 0) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Please select at least one hospital.",
      });
      return;
    }
    for (const hospId of selectedHospitalIds) {
      const deptsForHosp = selectedDeptsByHospital[hospId] || [];
      if (deptsForHosp.length === 0) {
        const hospName =
          assignHospitals.find((h) => h.id === hospId)?.hospitalName ||
          "selected hospital";
        Toast.show({
          type: "error",
          text1: "Validation",
          text2: `Please select at least one department for ${hospName}.`,
        });
        return;
      }
    }
    try {
      setAssigning(true);
      for (const hospId of toRemove) {
        await unassignDoctorFromHospital(assignDoctorTarget.id, hospId);
      }
      for (const hospId of selectedHospitalIds) {
        await assignDoctorDepartments(assignDoctorTarget.id, {
          hospitalId: hospId,
          departmentIds: selectedDeptsByHospital[hospId] || [],
        });
      }
      const totalDepartments = selectedHospitalIds.reduce(
        (sum, hospId) => sum + (selectedDeptsByHospital[hospId]?.length || 0),
        0,
      );
      Toast.show({
        type: "success",
        text1:
          selectedHospitalIds.length === 0 && toRemove.length > 0
            ? "Hospital Assignment Removed"
            : "Departments Updated",
        text2:
          selectedHospitalIds.length === 0 && toRemove.length > 0
            ? `Removed from ${toRemove.length} hospital(s).`
            : `Saved ${totalDepartments} department(s) across ${selectedHospitalIds.length} hospital(s)` +
              (toRemove.length ? `, removed from ${toRemove.length}.` : "."),
      });
      setShowAssignModal(false);
      await fetchDoctors(searchQuery, page);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Assignment Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Could not assign departments.",
      });
    } finally {
      setAssigning(false);
    }
  };

  /*
   * ---------------------------------------------------------
   * RENDER
   * ---------------------------------------------------------
   */

  const displayedDoctors = doctors.filter((d) => {
    const assigned = hasAssignedDepartment(d);
    if (doctorFilter === "NEEDS_VERIFICATION")
      return d.verificationStatus !== "APPROVED";
    if (doctorFilter === "NEEDS_ASSIGNMENT")
      return d.verificationStatus === "APPROVED" && !assigned;
    if (doctorFilter === "APPROVED")
      return d.verificationStatus === "APPROVED" && assigned;
    return true;
  });

  return (
    <View style={styles.container}>
      {/* HEADER */}

      <View
        style={[
          styles.sectionHeader,
          {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10,
            zIndex: 50,
          },
        ]}
      >
        <Text style={styles.sectionTitle}>Manage Doctors</Text>
        {hospitals.length > 1 && onSelectHospital && (
          <View style={{ position: "relative", zIndex: 50 }}>
            <TouchableOpacity
              onPress={() => setHospitalMenuOpen((prev) => !prev)}
              activeOpacity={0.75}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: "#CBD5E1",
                backgroundColor: "#FFFFFF",
                maxWidth: 260,
              }}
            >
              <Ionicons name="business" size={15} color={AdminTheme.primary} />
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 13,
                  fontWeight: "600",
                  color: "#0F172A",
                  flexShrink: 1,
                }}
              >
                {hospitals.find((h) => h.id === activeHospitalId)
                  ?.hospitalName || "Select Hospital"}
              </Text>
              <Ionicons
                name={hospitalMenuOpen ? "chevron-up" : "chevron-down"}
                size={16}
                color="#64748B"
              />
            </TouchableOpacity>

            {hospitalMenuOpen && (
              <View
                style={{
                  position: "absolute",
                  top: "100%",
                  right: 0,
                  marginTop: 4,
                  minWidth: 260,
                  borderWidth: 1,
                  borderColor: "#CBD5E1",
                  borderRadius: 12,
                  backgroundColor: "#FFFFFF",
                  overflow: "hidden",
                  zIndex: 100,
                  elevation: 8,
                  boxShadow: "0 8px 20px rgba(15, 23, 42, 0.14)",
                } as any}
              >
                {hospitals.map((h) => {
                  const selected = h.id === activeHospitalId;
                  return (
                    <TouchableOpacity
                      key={h.id}
                      onPress={() => {
                        setHospitalMenuOpen(false);
                        onSelectHospital(h.id);
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingHorizontal: 14,
                        paddingVertical: 11,
                        backgroundColor: selected
                          ? AdminTheme.primaryBg
                          : "#FFFFFF",
                        borderBottomWidth: 1,
                        borderBottomColor: "#F1F5F9",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: selected ? "700" : "500",
                          color: selected ? AdminTheme.primary : "#0F172A",
                        }}
                      >
                        {h.hospitalName}
                      </Text>
                      {selected && (
                        <Ionicons
                          name="checkmark"
                          size={16}
                          color={AdminTheme.primary}
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </View>


      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: 12 }}
        contentContainerStyle={{ gap: 8 }}
      >
        {[
          { key: "ALL", label: "All Doctors" },
          { key: "NEEDS_VERIFICATION", label: "Needs Verification" },
          { key: "NEEDS_ASSIGNMENT", label: "Needs Assignment" },
          { key: "APPROVED", label: "Verified & Assigned" },
        ].map((tab) => {
          const active = doctorFilter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.filterChip,
                active && styles.filterChipActive,
              ]}
              onPress={() => setDoctorFilter(tab.key as any)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  active && styles.filterChipTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* SEARCH */}

      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Search doctors by name, email, or specialization..."
      />

      {/* DOCTOR LIST */}

      {loading && doctors.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={AdminTheme.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={{ color: AdminTheme.danger, marginBottom: 12 }}>
            Failed to load doctors
          </Text>
          <TouchableOpacity
            onPress={() => fetchDoctors(searchQuery, page)}
            style={{
              backgroundColor: AdminTheme.primary,
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: "#FFF", fontWeight: "600" }}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : displayedDoctors.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons
            name="medkit-outline"
            size={40}
            color={AdminTheme.textSecondary}
          />

          <Text style={styles.emptyStateText}>No doctors found.</Text>
        </View>
      ) : (
        <View style={{ gap: 16, paddingBottom: 16 }}>
          {displayedDoctors.map((doctor) => {
            const verificationStyle = getStatusStyle(
              doctor.verificationStatus || "PENDING",
            );
            const doctorStatusStyle = getDoctorStatusStyle(doctor.status);
            const isPendingReg = isDoctorProfileIncomplete(doctor);
            const stepInfo = getOnboardingStepInfo(doctor);
            const assignedDeptNames =
              doctor.assignedDepartments && doctor.assignedDepartments.length > 0
                ? doctor.assignedDepartments
                    .map((d) => d.departmentName)
                    .join(", ")
                : doctor.departmentName || "Not Assigned";

            return (
              <View
                key={doctor.id}
                style={[
                  styles.verticalCard,
                  { borderTopColor: verificationStyle.bg, borderTopWidth: 4 },
                ]}
              >
                <View style={styles.verticalCardContent}>
                  <Text style={styles.tableRowTitle} numberOfLines={1}>
                    {doctor.accountName || "Unknown Doctor"}
                  </Text>
                  <Text style={styles.tableRowSubtitle} numberOfLines={1}>
                    Email: {doctor.accountEmail || "N/A"}
                  </Text>
                  <Text style={styles.tableRowSubtitle} numberOfLines={1}>
                    Registered: {formatRegistrationDate(doctor.createdAt)}
                  </Text>
                  <Text style={styles.tableRowSubtitle} numberOfLines={1}>
                    Specialization: {doctor.specialization || "Not Provided"}
                  </Text>
                  {getAssignedHospitals(doctor).length > 0 ? (
                    getAssignedHospitals(doctor).map((h) => (
                      <Text
                        key={h.id}
                        style={styles.tableRowSubtitle}
                        numberOfLines={2}
                      >
                        Hospital: {h.name} — {h.depts.join(", ")}
                      </Text>
                    ))
                  ) : (
                    <Text style={styles.tableRowSubtitle} numberOfLines={1}>
                      Hospital: {doctor.hospitalName || "Pending Hospital Assignment"}
                    </Text>
                  )}
                  <View
                    style={[
                      styles.incompleteBadge,
                      {
                        backgroundColor: stepInfo.bg,
                        borderColor: stepInfo.color + "33",
                      },
                    ]}
                  >
                    <Ionicons
                      name={stepInfo.icon}
                      size={14}
                      color={stepInfo.color}
                    />
                    <Text
                      style={[
                        styles.incompleteBadgeText,
                        { color: stepInfo.color },
                      ]}
                    >
                      {stepInfo.stepLabel}
                    </Text>
                  </View>
                </View>

                <View style={{ marginVertical: 12, gap: 8 }}>
                  <View
                    style={[
                      styles.statusBadgeDot,
                      { backgroundColor: verificationStyle.bg },
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: verificationStyle.text },
                      ]}
                    />
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: verificationStyle.text },
                      ]}
                    >
                      Verification: {doctor.verificationStatus || "PENDING"}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadgeDot,
                      { backgroundColor: doctorStatusStyle.backgroundColor },
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: doctorStatusStyle.color },
                      ]}
                    />
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: doctorStatusStyle.color },
                      ]}
                    >
                      Status: {doctor.status || "N/A"}
                    </Text>
                  </View>
                </View>

                <View style={[styles.verticalCardActions, { gap: 10, flexWrap: "wrap" }]}>
                  {!doctor.accountBlocked && (
                  <>
                  <TouchableOpacity
                    onPress={() => openVerifyModal(doctor)}
                    style={[
                      styles.cardActionBtn,
                      doctor.verificationStatus !== "APPROVED" &&
                        hasProfessionalDetails(doctor) && {
                          backgroundColor: AdminTheme.success,
                        },
                    ]}
                  >
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={16}
                      color={
                        doctor.verificationStatus !== "APPROVED" &&
                        hasProfessionalDetails(doctor)
                          ? "#FFFFFF"
                          : AdminTheme.success
                      }
                    />
                    <Text
                      style={{
                        color:
                          doctor.verificationStatus !== "APPROVED" &&
                          hasProfessionalDetails(doctor)
                            ? "#FFFFFF"
                            : AdminTheme.success,
                        fontSize: 13,
                        fontWeight: "700",
                      }}
                    >
                      {doctor.verificationStatus === "APPROVED"
                        ? "View Verification"
                        : doctor.verificationStatus === "REJECTED"
                          ? "Review & Verify"
                          : "Verify Doctor"}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => openAssignModal(doctor)}
                    style={[
                      styles.cardActionBtn,
                      {
                        backgroundColor:
                          doctor.verificationStatus === "APPROVED" &&
                          !hasAssignedDepartment(doctor)
                            ? AdminTheme.primary
                            : AdminTheme.primaryBg,
                        opacity:
                          doctor.verificationStatus === "APPROVED" ? 1 : 0.65,
                      },
                    ]}
                  >
                    <Ionicons
                      name="git-network-outline"
                      size={16}
                      color={
                        doctor.verificationStatus === "APPROVED" &&
                        !hasAssignedDepartment(doctor)
                          ? "#FFFFFF"
                          : AdminTheme.primary
                      }
                    />
                    <Text
                      style={{
                        color:
                          doctor.verificationStatus === "APPROVED" &&
                          !hasAssignedDepartment(doctor)
                            ? "#FFFFFF"
                            : AdminTheme.primary,
                        fontSize: 13,
                        fontWeight: "700",
                      }}
                    >
                      {hasAssignedDepartment(doctor)
                        ? "Edit / Unassign Hospital"
                        : "Assign Hospital & Dept"}
                    </Text>
                  </TouchableOpacity>
                  </>
                  )}
                  <TouchableOpacity
                    onPress={() => setBlockTarget(doctor)}
                    style={[
                      styles.cardActionBtn,
                      {
                        backgroundColor: doctor.accountBlocked
                          ? AdminTheme.success
                          : "rgba(239,68,68,0.10)",
                      },
                    ]}
                  >
                    <Ionicons
                      name={doctor.accountBlocked ? "lock-open-outline" : "ban-outline"}
                      size={16}
                      color={doctor.accountBlocked ? "#FFFFFF" : AdminTheme.danger}
                    />
                    <Text
                      style={{
                        color: doctor.accountBlocked ? "#FFFFFF" : AdminTheme.danger,
                        fontSize: 13,
                        fontWeight: "700",
                      }}
                    >
                      {doctor.accountBlocked ? "Unblock Doctor" : "Block Doctor"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* PAGINATION */}

      {!loading && doctors.length > 0 && (
        <PaginationControls
          currentPage={page}
          totalPages={totalPages}
          totalElements={totalElements}
          onPageChange={setPage}
        />
      )}

      {/* VERIFICATION / DETAILS MODAL */}

      <Modal
        visible={showModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {/* MODAL HEADER */}

            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalTitle}>
                  {step === 1
                    ? "Step 1: Verify License"
                    : step === 2
                      ? "Step 2: Verify Degree"
                      : step === 3
                        ? "Step 3: Check Specialization"
                        : "Step 4: Final Status"}
                </Text>

                <Text style={styles.modalSubtitle}>
                  {selectedDoctor?.accountName || "Doctor"}
                </Text>
              </View>

              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* PROGRESS */}

            <View style={styles.progressContainer}>
              {[1, 2, 3, 4].map((s) => (
                <View key={s} style={styles.progressStep}>
                  <View
                    style={[
                      styles.progressCircle,
                      step >= s && styles.progressCircleActive,
                    ]}
                  >
                    {step > s ? (
                      <Ionicons name="checkmark" size={14} color="#FFF" />
                    ) : (
                      <Text
                        style={[
                          styles.progressStepText,
                          step >= s && styles.progressStepTextActive,
                        ]}
                      >
                        {s}
                      </Text>
                    )}
                  </View>

                  {s < 4 && (
                    <View
                      style={[
                        styles.progressLine,
                        step > s && styles.progressLineActive,
                      ]}
                    />
                  )}
                </View>
              ))}
            </View>

            <ScrollView
              style={{
                maxHeight: 550,
              }}
            >
              {/* DOCTOR DETAILS */}

              {selectedDoctor && (
                <View style={styles.detailsCard}>
                  <Text style={styles.detailsTitle}>Doctor Details</Text>

                  <Text style={styles.detailText}>
                    Name: {selectedDoctor.accountName || "N/A"}
                  </Text>

                  <Text style={styles.detailText}>
                    Email: {selectedDoctor.accountEmail || "N/A"}
                  </Text>

                  <Text style={styles.detailText}>
                    Registered: {formatRegistrationDate(selectedDoctor.createdAt)}
                  </Text>

                  <Text style={styles.detailText}>
                    Hospital: {selectedDoctor.hospitalName || "N/A"}
                  </Text>

                  <Text style={styles.detailText}>
                    Department: {selectedDoctor.departmentName || "N/A"}
                  </Text>

                  <Text style={styles.detailText}>
                    Assigned Dept(s):{" "}
                    {selectedDoctor.assignedDepartments &&
                    selectedDoctor.assignedDepartments.length > 0
                      ? selectedDoctor.assignedDepartments
                          .map((d) => d.departmentName)
                          .join(", ")
                      : selectedDoctor.departmentName || "Not Assigned"}
                  </Text>

                  <Text style={styles.detailText}>
                    Specialization: {selectedDoctor.specialization || "N/A"}
                  </Text>

                  <Text style={styles.detailText}>
                    Qualification: {selectedDoctor.qualification || "N/A"}
                  </Text>

                  <Text style={styles.detailText}>
                    Experience: {selectedDoctor.experience ?? 0} years
                  </Text>

                  <Text style={styles.detailText}>
                    Consultation Fee: {selectedDoctor.consultationFee ?? "N/A"}
                  </Text>

                  <Text style={styles.detailText}>
                    License: {selectedDoctor.licenseNumber || "N/A"}
                  </Text>

                  <Text style={styles.detailText}>
                    Doctor Account Status: {selectedDoctor.status || "INACTIVE"}
                  </Text>

                  <Text style={styles.detailText}>
                    Doctor Verification:{" "}
                    {selectedDoctor.verificationStatus || "PENDING"}
                  </Text>
                </View>
              )}

              {/* STEP 1 */}

              {step === 1 && (
                <View>
                  <TouchableOpacity
                    style={styles.checkboxRow}
                    onPress={() => setVerifyLicense(!verifyLicense)}
                  >
                    <Ionicons
                      name={verifyLicense ? "checkbox" : "square-outline"}
                      size={24}
                      color={verifyLicense ? "#10B981" : "#94A3B8"}
                    />

                    <Text style={styles.checkboxLabel}>
                      I confirm the license is valid
                    </Text>
                  </TouchableOpacity>

                  {/* REJECT LICENSE BUTTON */}

                  {!showRejectLicense ? (
                    <TouchableOpacity
                      style={styles.rejectLicenseBtn}
                      onPress={() => setShowRejectLicense(true)}
                    >
                      <Ionicons
                        name="close-circle-outline"
                        size={20}
                        color={AdminTheme.danger}
                      />

                      <Text style={styles.rejectLicenseBtnText}>
                        Reject License
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.rejectLicenseCard}>
                      <View style={styles.rejectLicenseCardHeader}>
                        <View style={styles.rejectLicenseCardHeaderLeft}>
                          <Ionicons
                            name="warning-outline"
                            size={18}
                            color={AdminTheme.danger}
                          />

                          <Text style={styles.rejectLicenseCardTitle}>
                            Reject License
                          </Text>
                        </View>

                        <TouchableOpacity
                          onPress={() => {
                            setShowRejectLicense(false);
                            setRejectLicenseRemarks("");
                          }}
                        >
                          <Ionicons name="close" size={20} color="#94A3B8" />
                        </TouchableOpacity>
                      </View>

                      <Text style={styles.rejectLicenseHint}>
                        This will immediately reject the doctor's verification.
                      </Text>

                      <TextInput
                        value={rejectLicenseRemarks}
                        onChangeText={setRejectLicenseRemarks}
                        placeholder="Enter reason for rejecting the license..."
                        multiline
                        numberOfLines={3}
                        style={styles.rejectLicenseInput}
                        textAlignVertical="top"
                      />

                      <TouchableOpacity
                        disabled={rejectingLicense}
                        style={[
                          styles.confirmRejectBtn,
                          rejectingLicense && {
                            opacity: 0.6,
                          },
                        ]}
                        onPress={async () => {
                          if (!rejectLicenseRemarks.trim()) {
                            Toast.show({
                              type: "error",
                              text1: "Reason Required",
                              text2:
                                "Please provide a reason for rejecting the license.",
                            });
                            return;
                          }

                          if (!selectedDoctor) {
                            return;
                          }

                          try {
                            setRejectingLicense(true);

                            await updateDoctorVerification(selectedDoctor.id, {
                              verificationStatus: "REJECTED",
                              licenseVerified: false,
                              degreeVerified: verifyDegree,
                              specializationVerified: verifySpecialization,
                              verificationRemarks: rejectLicenseRemarks.trim(),
                            });

                            Toast.show({
                              type: "success",
                              text1: "License Rejected",
                              text2:
                                "Doctor verification has been rejected due to invalid license.",
                            });

                            setShowModal(false);

                            await fetchDoctors(searchQuery, page);
                          } catch (err: any) {
                            Toast.show({
                              type: "error",
                              text1: "Rejection Failed",
                              text2:
                                err?.response?.data?.message ||
                                err?.message ||
                                "Unable to reject the license.",
                            });
                          } finally {
                            setRejectingLicense(false);
                          }
                        }}
                      >
                        {rejectingLicense ? (
                          <ActivityIndicator size="small" color="#FFF" />
                        ) : (
                          <>
                            <Ionicons
                              name="close-circle"
                              size={18}
                              color="#FFF"
                            />

                            <Text style={styles.confirmRejectBtnText}>
                              Confirm Rejection
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {/* STEP 2 */}

              {step === 2 && (
                <TouchableOpacity
                  style={styles.checkboxRow}
                  onPress={() => setVerifyDegree(!verifyDegree)}
                >
                  <Ionicons
                    name={verifyDegree ? "checkbox" : "square-outline"}
                    size={24}
                    color={verifyDegree ? "#10B981" : "#94A3B8"}
                  />

                  <Text style={styles.checkboxLabel}>
                    I confirm the degree is verified
                  </Text>
                </TouchableOpacity>
              )}

              {/* STEP 3 */}

              {step === 3 && (
                <TouchableOpacity
                  style={styles.checkboxRow}
                  onPress={() => setVerifySpecialization(!verifySpecialization)}
                >
                  <Ionicons
                    name={verifySpecialization ? "checkbox" : "square-outline"}
                    size={24}
                    color={verifySpecialization ? "#10B981" : "#94A3B8"}
                  />

                  <Text style={styles.checkboxLabel}>
                    I confirm the specialization matches
                  </Text>
                </TouchableOpacity>
              )}

              {/* STEP 4 */}

              {step === 4 && (
                <View>
                  <Text style={styles.sectionLabel}>
                    Final Verification Decision
                  </Text>

                  <View style={styles.statusButtonsRow}>
                    {/* APPROVE */}

                    <TouchableOpacity
                      style={[
                        styles.bigActionBtn,
                        verificationStatus === "APPROVED"
                          ? {
                              backgroundColor: AdminTheme.success,
                            }
                          : {
                              backgroundColor: AdminTheme.surfaceAlt,
                              borderWidth: 1,
                              borderColor: AdminTheme.border,
                            },
                      ]}
                      onPress={() => setVerificationStatus("APPROVED")}
                    >
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={24}
                        color={
                          verificationStatus === "APPROVED"
                            ? "#FFF"
                            : AdminTheme.success
                        }
                      />

                      <Text
                        style={[
                          styles.bigActionBtnText,
                          {
                            color:
                              verificationStatus === "APPROVED"
                                ? "#FFF"
                                : AdminTheme.textPrimary,
                          },
                        ]}
                      >
                        Approve
                      </Text>
                    </TouchableOpacity>

                    {/* REJECT */}

                    <TouchableOpacity
                      style={[
                        styles.bigActionBtn,
                        verificationStatus === "REJECTED"
                          ? {
                              backgroundColor: AdminTheme.danger,
                            }
                          : {
                              backgroundColor: AdminTheme.surfaceAlt,
                              borderWidth: 1,
                              borderColor: AdminTheme.border,
                            },
                      ]}
                      onPress={() => setVerificationStatus("REJECTED")}
                    >
                      <Ionicons
                        name="close-circle-outline"
                        size={24}
                        color={
                          verificationStatus === "REJECTED"
                            ? "#FFF"
                            : AdminTheme.danger
                        }
                      />

                      <Text
                        style={[
                          styles.bigActionBtnText,
                          {
                            color:
                              verificationStatus === "REJECTED"
                                ? "#FFF"
                                : AdminTheme.textPrimary,
                          },
                        ]}
                      >
                        Reject
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* REMARKS */}

                  <Text style={styles.sectionLabel}>Verification Remarks</Text>

                  <TextInput
                    value={verificationRemarks}
                    onChangeText={setVerificationRemarks}
                    placeholder={
                      verificationStatus === "REJECTED"
                        ? "Enter reason for rejection..."
                        : "Optional verification remarks..."
                    }
                    multiline
                    numberOfLines={4}
                    style={styles.remarksInput}
                    textAlignVertical="top"
                  />

                  {/* VERIFICATION SUMMARY */}

                  <Text style={styles.verificationSummary}>
                    License: {verifyLicense ? "Verified ✓" : "Not Verified"}
                  </Text>

                  <Text style={styles.verificationSummary}>
                    Degree: {verifyDegree ? "Verified ✓" : "Not Verified"}
                  </Text>

                  <Text style={styles.verificationSummary}>
                    Specialization:{" "}
                    {verifySpecialization ? "Verified ✓" : "Not Verified"}
                  </Text>

                  {/* DOCTOR STATUS MANAGEMENT */}

                  {selectedDoctor?.verificationStatus === "APPROVED" && (
                    <>
                      <Text style={styles.sectionLabel}>
                        Doctor Account Status
                      </Text>

                      <View style={styles.doctorStatusRow}>
                        {/* ACTIVE */}
                        {(selectedDoctor?.status === "INACTIVE" ||
                          selectedDoctor?.status === "SUSPENDED") && (
                          <TouchableOpacity
                            disabled={saving}
                            onPress={() =>
                              selectedDoctor &&
                              handleDoctorStatus(selectedDoctor, "ACTIVE")
                            }
                            style={[styles.doctorStatusButton]}
                          >
                            <Ionicons
                              name="checkmark-circle-outline"
                              size={18}
                              color={AdminTheme.success}
                            />

                            <Text style={[styles.doctorStatusButtonText]}>
                              Activate
                            </Text>
                          </TouchableOpacity>
                        )}

                        {/* INACTIVE */}
                        {selectedDoctor?.status === "ACTIVE" && (
                          <TouchableOpacity
                            disabled={saving}
                            onPress={() =>
                              selectedDoctor &&
                              handleDoctorStatus(selectedDoctor, "INACTIVE")
                            }
                            style={[styles.doctorStatusButton]}
                          >
                            <Ionicons
                              name="pause-circle-outline"
                              size={18}
                              color={AdminTheme.textSecondary}
                            />

                            <Text style={[styles.doctorStatusButtonText]}>
                              Deactivate
                            </Text>
                          </TouchableOpacity>
                        )}

                        {/* SUSPENDED */}
                        {(selectedDoctor?.status === "ACTIVE" ||
                          selectedDoctor?.status === "INACTIVE") && (
                          <TouchableOpacity
                            disabled={saving}
                            onPress={() =>
                              selectedDoctor &&
                              handleDoctorStatus(selectedDoctor, "SUSPENDED")
                            }
                            style={[styles.doctorStatusButton]}
                          >
                            <Ionicons
                              name="ban-outline"
                              size={18}
                              color={AdminTheme.danger}
                            />

                            <Text style={[styles.doctorStatusButtonText]}>
                              Suspend
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </>
                  )}
                </View>
              )}

              {/* MODAL ACTIONS */}

              <View style={styles.modalActionRow}>
                {step > 1 ? (
                  <TouchableOpacity
                    onPress={() => setStep(step - 1)}
                    style={styles.modalCancelBtn}
                  >
                    <Text style={styles.modalCancelText}>Back</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={() => setShowModal(false)}
                    style={styles.modalCancelBtn}
                  >
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                )}

                {step < 4 ? (
                  <PrimaryButton
                    title="Next"
                    onPress={handleNextStep}
                    style={{
                      flex: 1,
                      width: "auto",
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                    }}
                  />
                ) : (
                  <PrimaryButton
                    title={
                      verificationStatus === "APPROVED"
                        ? "Approve Doctor"
                        : verificationStatus === "REJECTED"
                          ? "Reject Doctor"
                          : "Save Verification"
                    }
                    onPress={handleUpdateVerification}
                    loading={saving}
                    style={{
                      flex: 1,
                      width: "auto",
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                    }}
                  />
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ASSIGN DEPARTMENT(S) MODAL */}
      <Modal
        visible={showAssignModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAssignModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: "85%" }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Manage Hospital & Departments</Text>
              <TouchableOpacity onPress={() => setShowAssignModal(false)}>
                <Ionicons
                  name="close"
                  size={24}
                  color={AdminTheme.textPrimary}
                />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.detailsCard}>
                <Text style={styles.tableRowTitle}>
                  {assignDoctorTarget?.accountName || "Doctor"}
                </Text>
                <Text style={styles.tableRowSubtitle}>
                  Email: {assignDoctorTarget?.accountEmail || "N/A"}
                </Text>
                <Text style={styles.tableRowSubtitle}>
                  Registered:{" "}
                  {formatRegistrationDate(assignDoctorTarget?.createdAt)}
                </Text>
                <Text style={styles.tableRowSubtitle}>
                  Current Hospital:{" "}
                  {assignDoctorTarget?.hospitalName || "Not Assigned"}
                </Text>
                <Text style={styles.tableRowSubtitle}>
                  Status:{" "}
                  {assignDoctorTarget?.onboardingStatus ||
                    (assignDoctorTarget?.profileCompleted === false
                      ? "PROFILE_INCOMPLETE"
                      : assignDoctorTarget?.verificationStatus || "PENDING")}
                </Text>
              </View>

              <Text style={[styles.sectionLabel, { marginTop: 4 }]}>
                Currently Assigned
              </Text>
              {assignDoctorTarget &&
              getAssignedHospitals(assignDoctorTarget).length > 0 ? (
                <View style={{ gap: 8, marginBottom: 14 }}>
                  {getAssignedHospitals(assignDoctorTarget).map((h) => {
                    const busy =
                      unassigningKey === `${assignDoctorTarget.id}:${h.id}`;
                    return (
                      <View
                        key={h.id}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          padding: 10,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: AdminTheme.border,
                          backgroundColor: AdminTheme.surface,
                          gap: 10,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{
                              fontWeight: "700",
                              fontSize: 13,
                              color: AdminTheme.textPrimary,
                            }}
                          >
                            {h.name}
                          </Text>
                          <Text
                            style={{ fontSize: 12, color: AdminTheme.textSecondary }}
                          >
                            {h.depts.join(", ")}
                          </Text>
                        </View>
                        <TouchableOpacity
                          disabled={busy || assigning}
                          onPress={() =>
                            handleUnassignHospital(assignDoctorTarget, h.id, h.name)
                          }
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 4,
                            paddingVertical: 6,
                            paddingHorizontal: 10,
                            borderRadius: 8,
                            backgroundColor: "rgba(239,68,68,0.10)",
                            opacity: busy ? 0.6 : 1,
                          }}
                        >
                          {busy ? (
                            <ActivityIndicator size="small" color={AdminTheme.danger} />
                          ) : (
                            <Ionicons
                              name="remove-circle-outline"
                              size={16}
                              color={AdminTheme.danger}
                            />
                          )}
                          <Text
                            style={{
                              color: AdminTheme.danger,
                              fontWeight: "700",
                              fontSize: 12,
                            }}
                          >
                            Unassign
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={{ color: AdminTheme.textSecondary, marginBottom: 12 }}>
                  Not assigned to any hospital yet.
                </Text>
              )}
              <Text style={[styles.sectionLabel, { marginTop: 4 }]}>
                Select One or More Hospitals ({selectedHospitalIds.length}{" "}
                selected)
              </Text>
              {assignHospitals.length === 0 ? (
                <Text
                  style={{ color: AdminTheme.textSecondary, marginBottom: 12 }}
                >
                  No authorized hospitals found. Please create a hospital first.
                </Text>
              ) : (
                <View style={{ gap: 8, marginBottom: 14 }}>
                  {assignHospitals.map((h) => {
                    const active = selectedHospitalIds.includes(h.id);
                    return (
                      <TouchableOpacity
                        key={h.id}
                        style={[
                          styles.checkboxRow,
                          active && {
                            borderColor: AdminTheme.primary,
                            backgroundColor: AdminTheme.primaryBg,
                          },
                        ]}
                        onPress={() => toggleHospitalSelection(h.id)}
                      >
                        <Ionicons
                          name={active ? "checkbox" : "square-outline"}
                          size={20}
                          color={
                            active ? AdminTheme.primary : AdminTheme.textMuted
                          }
                        />
                        <Text style={styles.checkboxLabel}>{h.hospitalName}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <Text style={styles.sectionLabel}>
                Select Active Department(s) per Hospital
              </Text>
              {loadingAssignDepts ? (
                <ActivityIndicator
                  size="small"
                  color={AdminTheme.primary}
                  style={{ marginVertical: 16 }}
                />
              ) : selectedHospitalIds.length === 0 ? (
                <Text style={{ color: AdminTheme.textSecondary, marginBottom: 12 }}>
                  Select at least one hospital above to choose departments.
                </Text>
              ) : (
                <View style={{ gap: 14, marginBottom: 16 }}>
                  {selectedHospitalIds.map((hospId) => {
                    const hosp = assignHospitals.find((h) => h.id === hospId);
                    const depts = hospitalDepartmentsMap[hospId] || [];
                    const selectedForHosp =
                      selectedDeptsByHospital[hospId] || [];
                    const docSpec = (
                      assignDoctorTarget?.specialization || ""
                    ).trim();
                    const matchesSpecialization = (deptName: string) => {
                      if (!docSpec) return true;
                      const d = deptName.toLowerCase().trim();
                      const s = docSpec.toLowerCase().trim();
                      if (d.includes(s) || s.includes(d)) return true;
                      // Allow general / multi-specialty departments
                      if (
                        /\b(general|emergency|opd|icu|casualty|medicine)\b/.test(
                          d,
                        )
                      ) {
                        return true;
                      }
                      // Stem common medical suffixes (e.g. Cardiologist <-> Cardiology)
                      const stem = (val: string) =>
                        val
                          .replace(
                            /(ologist|ology|iatrician|iatrics|iatry|ist|ics|y)$/i,
                            "",
                          )
                          .slice(0, 6);
                      const dStem = stem(d);
                      const sStem = stem(s);
                      return (
                        dStem.length >= 4 &&
                        sStem.length >= 4 &&
                        (d.startsWith(sStem) || s.startsWith(dStem))
                      );
                    };
                    const matchingDepts = depts.filter((d) =>
                      matchesSpecialization(d.departmentName),
                    );
                    return (
                      <View
                        key={hospId}
                        style={{
                          padding: 10,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: AdminTheme.border,
                          backgroundColor: AdminTheme.surface,
                          gap: 8,
                        }}
                      >
                        <Text
                          style={{
                            fontWeight: "700",
                            fontSize: 13,
                            color: AdminTheme.textPrimary,
                          }}
                        >
                          {hosp?.hospitalName || "Hospital"}
                        </Text>
                        {matchingDepts.length === 0 ? (
                          <Text
                            style={{
                              color: AdminTheme.textSecondary,
                              fontSize: 12,
                            }}
                          >
                            {depts.length === 0
                              ? "No active departments found for this hospital."
                              : `No matching department for ${docSpec} in this hospital.`}
                          </Text>
                        ) : (
                          matchingDepts.map((d) => {
                            const checked = selectedForHosp.includes(d.id);
                            return (
                              <TouchableOpacity
                                key={d.id}
                                style={[
                                  styles.checkboxRow,
                                  checked && {
                                    borderColor: AdminTheme.primary,
                                    backgroundColor: AdminTheme.primaryBg,
                                  },
                                ]}
                                onPress={() =>
                                  toggleDepartmentForHospital(hospId, d.id)
                                }
                              >
                                <Ionicons
                                  name={checked ? "checkbox" : "square-outline"}
                                  size={20}
                                  color={
                                    checked
                                      ? AdminTheme.primary
                                      : AdminTheme.textMuted
                                  }
                                />
                                <Text style={[styles.checkboxLabel, { flex: 1 }]}>
                                  {d.departmentName}
                                </Text>
                              </TouchableOpacity>
                            );
                          })
                        )}
                      </View>
                    );
                  })}
                </View>
              )}

              <View style={styles.modalActionRow}>
                <TouchableOpacity
                  onPress={() => setShowAssignModal(false)}
                  style={styles.modalCancelBtn}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <PrimaryButton
                  title="Save Changes"
                  onPress={handleSaveAssignedDepartments}
                  loading={assigning}
                  disabled={
                    assigning ||
                    loadingAssignDepts ||
                    (selectedHospitalIds.length === 0 &&
                      !(assignDoctorTarget &&
                        getAssignedHospitalIds(assignDoctorTarget).length > 0)) ||
                    selectedHospitalIds.some(
                      (hid) => (selectedDeptsByHospital[hid] || []).length === 0,
                    )
                  }
                  style={{
                    flex: 1,
                    width: "auto",
                    paddingVertical: 12,
                    paddingHorizontal: 16,
                  }}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* BLOCK / UNBLOCK CONFIRMATION MODAL */}
      <Modal
        visible={!!blockTarget}
        transparent
        animationType="fade"
        onRequestClose={() => !blocking && setBlockTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {blockTarget?.accountBlocked ? "Unblock Doctor" : "Block Doctor"}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {blockTarget?.accountName || blockTarget?.accountEmail || ""}
                </Text>
              </View>
            </View>

            <Text style={{ color: AdminTheme.textSecondary, fontSize: 14, lineHeight: 20, marginVertical: 12 }}>
              {blockTarget?.accountBlocked
                ? "This will restore the doctor's login access. The doctor will remain unverified and unassigned until you verify them and assign a hospital & department again."
                : "This will immediately block the doctor's login, revoke their verification, and remove all hospital and department assignments. This cannot be undone automatically — the doctor will need to be re-verified and re-assigned after unblocking."}
            </Text>

            <View style={styles.modalActionRow}>
              <TouchableOpacity
                onPress={() => setBlockTarget(null)}
                style={styles.modalCancelBtn}
                disabled={blocking}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirmBlockToggle}
                disabled={blocking}
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  paddingVertical: 12,
                  borderRadius: 12,
                  backgroundColor: blockTarget?.accountBlocked
                    ? AdminTheme.success
                    : AdminTheme.danger,
                  opacity: blocking ? 0.7 : 1,
                }}
              >
                {blocking && <ActivityIndicator size="small" color="#FFFFFF" />}
                <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 14 }}>
                  {blockTarget?.accountBlocked ? "Unblock" : "Block Doctor"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/*
 * =========================================================
 * STYLES
 * =========================================================
 */

const styles = StyleSheet.create({
  container: {
    paddingBottom: 20,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: AdminTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },
  filterChipActive: {
    backgroundColor: AdminTheme.primary,
    borderColor: AdminTheme.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: AdminTheme.textSecondary,
  },
  filterChipTextActive: {
    color: "#FFFFFF",
  },
  incompleteBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#F59E0B",
    alignSelf: "flex-start",
  },
  incompleteBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#92400E",
    flexShrink: 1,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 200,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
  },

  emptyState: {
    padding: 30,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.5)",
    borderRadius: 12,
  },

  emptyStateText: {
    color: AdminTheme.textSecondary,
    marginTop: 8,
  },

  verticalCard: {
    backgroundColor: AdminTheme.surface,
    width: "100%",
    padding: 16,
    borderRadius: AdminTheme.borderRadius.xl,
    ...AdminTheme.shadows.medium,
    marginBottom: 16,
  },
  verticalCardContent: { flex: 1 },
  tableRowTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
    marginBottom: 4,
  },
  tableRowSubtitle: { fontSize: 13, color: AdminTheme.textSecondary },
  statusBadgeDot: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: AdminTheme.borderRadius.pill,
    alignSelf: "flex-start",
    gap: 6,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  verticalCardActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: AdminTheme.border,
  },
  cardActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
  },

  verifyBtnText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "bold",
  },

  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: AdminTheme.borderRadius.pill,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  modalContainer: {
    backgroundColor: AdminTheme.surface,
    width: "100%",
    maxWidth: 500,
    borderRadius: AdminTheme.borderRadius.xl,
    padding: 24,
    ...AdminTheme.shadows.medium,
  },

  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },

  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
  },

  modalSubtitle: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    marginTop: 2,
  },

  progressContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    paddingHorizontal: 10,
  },

  progressStep: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },

  progressCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: AdminTheme.border,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 2,
  },

  progressCircleActive: {
    backgroundColor: AdminTheme.primary,
  },

  progressStepText: {
    color: AdminTheme.textMuted,
    fontSize: 12,
    fontWeight: "bold",
  },

  progressStepTextActive: {
    color: "#FFF",
  },

  progressLine: {
    flex: 1,
    height: 4,
    backgroundColor: AdminTheme.border,
    marginHorizontal: -5,
    zIndex: 1,
  },

  progressLineActive: {
    backgroundColor: AdminTheme.primary,
  },

  detailsCard: {
    backgroundColor: AdminTheme.surfaceAlt,
    padding: 15,
    borderRadius: 12,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },

  detailsTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
    marginBottom: 10,
  },

  detailText: {
    fontSize: 14,
    color: AdminTheme.textPrimary,
    marginBottom: 6,
  },

  sectionLabel: {
    fontSize: 15,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
    marginTop: 10,
    marginBottom: 10,
  },

  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    marginTop: 10,
    gap: 10,
    backgroundColor: AdminTheme.surfaceAlt,
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },

  checkboxLabel: {
    fontSize: 15,
    color: AdminTheme.textPrimary,
    fontWeight: "600",
  },

  statusButtonsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },

  bigActionBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },

  bigActionBtnText: {
    fontSize: 16,
    fontWeight: "bold",
  },

  remarksInput: {
    borderWidth: 1,
    borderColor: AdminTheme.border,
    backgroundColor: AdminTheme.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    minHeight: 100,
    fontSize: 14,
    color: AdminTheme.textPrimary,
    marginBottom: 15,
  },

  verificationSummary: {
    fontSize: 14,
    color: AdminTheme.textSecondary,
    marginBottom: 6,
  },

  doctorStatusRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20,
  },

  doctorStatusButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: AdminTheme.border,
    backgroundColor: AdminTheme.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: 6,
  },

  doctorStatusButtonText: {
    fontSize: 12,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
  },

  activeStatusButton: {
    backgroundColor: AdminTheme.success,
    borderColor: AdminTheme.success,
  },

  activeStatusButtonText: {
    color: "#FFF",
  },

  inactiveStatusButton: {
    backgroundColor: AdminTheme.textSecondary,
    borderColor: AdminTheme.textSecondary,
  },

  inactiveStatusButtonText: {
    color: "#FFF",
  },

  suspendedStatusButton: {
    backgroundColor: AdminTheme.danger,
    borderColor: AdminTheme.danger,
  },

  suspendedStatusButtonText: {
    color: "#FFF",
  },

  modalActionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 12,
    marginTop: 20,
  },

  modalCancelBtn: {
    padding: 12,
  },

  modalCancelText: {
    color: "#64748B",
    fontWeight: "bold",
  },

  rejectLicenseBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: AdminTheme.danger,
    borderStyle: "dashed" as any,
    backgroundColor: "rgba(239,68,68,0.06)",
    marginBottom: 10,
  },

  rejectLicenseBtnText: {
    fontSize: 14,
    fontWeight: "bold" as any,
    color: AdminTheme.danger,
  },

  rejectLicenseCard: {
    backgroundColor: "rgba(239,68,68,0.04)",
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.25)",
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
  },

  rejectLicenseCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },

  rejectLicenseCardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  rejectLicenseCardTitle: {
    fontSize: 15,
    fontWeight: "bold" as any,
    color: AdminTheme.danger,
  },

  rejectLicenseHint: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    marginBottom: 12,
  },

  rejectLicenseInput: {
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.3)",
    backgroundColor: "#FFF",
    borderRadius: 10,
    padding: 12,
    minHeight: 80,
    fontSize: 14,
    color: AdminTheme.textPrimary,
    marginBottom: 12,
  },

  confirmRejectBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: AdminTheme.danger,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },

  confirmRejectBtnText: {
    fontSize: 14,
    fontWeight: "bold" as any,
    color: "#FFF",
  },
});
