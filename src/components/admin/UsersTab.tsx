import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView, FlatList, Modal, TextInput } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { getAllUsers, UserResponse } from "../../services/UserService";
import { toggleUserBlock } from "../../services/AdminService";

import SearchBar from "../ui/SearchBar";
import PaginationControls from "../ui/PaginationControls";
import { AdminTheme } from "../../constants/adminTheme";
import LoadingIndicator from "../ui/LoadingIndicator";

import {
  DoctorVerificationStatus,
  updateDoctorStatus,
  updateDoctorVerification,
  DoctorStatus,
} from "../../services/AdminService";
import {
  DoctorResponse,
  getAllDoctors,
} from "../../services/DoctorService";
import {
  PatientResponse,
  getAllPatients,
} from "../../services/PatientService";
import PrimaryButton from "../buttons/PrimaryButton";

const PAGE_SIZE = 4;

interface UsersTabProps {
  selectedHospitalId?: string;
}

export default function UsersTab({ selectedHospitalId }: UsersTabProps = {}) {
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [error, setError] = useState(false);

  const [activeFilter, setActiveFilter] = useState<
    "ALL" | "PATIENT" | "DOCTOR" | "ADMIN" | "RECEPTIONIST"
  >("ALL");

  // Doctor Verification / Management Modal State
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorResponse | null>(null);
  const [showDoctorModal, setShowDoctorModal] = useState(false);
  const [doctorStep, setDoctorStep] = useState(1);
  const [verifyLicense, setVerifyLicense] = useState(false);
  const [verifyDegree, setVerifyDegree] = useState(false);
  const [verifySpecialization, setVerifySpecialization] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<DoctorVerificationStatus>("PENDING");
  const [verificationRemarks, setVerificationRemarks] = useState("");
  const [savingDoctor, setSavingDoctor] = useState(false);
  const [showRejectLicense, setShowRejectLicense] = useState(false);
  const [rejectLicenseRemarks, setRejectLicenseRemarks] = useState("");
  const [rejectingLicense, setRejectingLicense] = useState(false);

  const fetchUsers = async (search = "", pageNum = 0, filter = "ALL") => {
    try {
      setLoading(true);
      setError(false);

      const requestSize = PAGE_SIZE;
      const requestPage = pageNum;
      const role = filter === "ALL" ? undefined : filter;

      const data = await getAllUsers(search, requestPage, requestSize, role, selectedHospitalId);

      let content = data.content || [];

      // Always enrich doctor users with their real doctor profile data (verificationStatus, licenseNumber, etc.)
      const hasDoctorUsers = content.some((u) => u.role?.toUpperCase() === "DOCTOR");
      if (hasDoctorUsers || filter === "DOCTOR") {
        try {
          const docData = await getAllDoctors(search, 0, 100);
          const docList = docData.content || [];
          if (docList.length > 0) {
            const docByAccountId = new Map<string, DoctorResponse>();
            const docById = new Map<string, DoctorResponse>();
            docList.forEach((d) => {
              if (d.accountId) docByAccountId.set(String(d.accountId).toLowerCase(), d);
              if (d.id) docById.set(String(d.id).toLowerCase(), d);
            });

            content = content.map((u) => {
              if (u.role?.toUpperCase() === "DOCTOR") {
                const uid = String(u.id).toLowerCase();
                const matchedDoc = docByAccountId.get(uid) || docById.get(uid);
                if (matchedDoc) {
                  return {
                    ...u,
                    doctorId: matchedDoc.id,
                    doctorDetails: matchedDoc,
                    verificationStatus: matchedDoc.verificationStatus,
                  };
                }
              }
              return u;
            });
          }
        } catch (enrichErr) {
          console.log("Error enriching doctor details", enrichErr);
        }
      }

      // If viewing DOCTOR filter and user list returned 0 doctors, enrich/fallback from getAllDoctors
      if (filter === "DOCTOR" && content.length === 0) {
        try {
          const docData = await getAllDoctors(search, requestPage, requestSize);
          if (docData.content && docData.content.length > 0) {
            content = docData.content.map((doc) => {
              const [firstName = "Dr.", ...lastParts] = (doc.accountName || "").split(" ");
              return {
                id: doc.accountId || doc.id,
                doctorId: doc.id,
                firstName,
                lastName: lastParts.join(" ") || "Doctor",
                email: (doc as any).email || `${(doc.accountName || "doctor").toLowerCase().replace(/[^a-z0-9]/g, "")}@healthnexus.org`,
                phoneNumber: (doc as any).phoneNumber || (doc as any).contactNumber,
                role: "DOCTOR",
                isActive: doc.status === "ACTIVE",
                doctorDetails: doc,
              };
            });
            setUsers(content);
            setTotalPages(docData.totalPages || 1);
            setTotalElements(docData.totalElements || content.length);
            return;
          }
        } catch (docErr) {
          console.log("Fallback doctors fetch error", docErr);
        }
      }

      // If viewing PATIENT or ALL filter, merge any missing patient records from getAllPatients
      if (filter === "PATIENT" || filter === "ALL") {
        try {
          const patientList = await getAllPatients(search, selectedHospitalId);
          if (patientList && patientList.length > 0) {
            const existingIds = new Set(content.map((u) => u.id));
            const existingEmails = new Set(content.map((u) => (u.email || "").toLowerCase().trim()).filter(Boolean));

            const extraPatients: UserResponse[] = [];
            for (const pat of patientList) {
              const patEmail = (pat as any).email ? (pat as any).email.toLowerCase().trim() : "";
              const patId = pat.accountId || pat.id;
              if (existingIds.has(patId) || (patEmail && existingEmails.has(patEmail))) {
                continue;
              }
              const [firstName = "Patient", ...lastParts] = (pat.accountName || "").split(" ");
              extraPatients.push({
                id: patId,
                firstName: firstName || "Patient",
                lastName: lastParts.join(" ") || "",
                email: (pat as any).email || `${(pat.accountName || "patient").toLowerCase().replace(/[^a-z0-9]/g, "")}@healthnexus.org`,
                phoneNumber: pat.phoneNumber || pat.emergencyContactPhone,
                role: "PATIENT",
                isActive: pat.status === "ACTIVE",
              });
            }

            if (extraPatients.length > 0) {
              const combined = [...content, ...extraPatients];
              const totalItems = (data.totalElements || content.length) + extraPatients.length;
              setUsers(combined.slice(0, requestSize));
              setTotalPages(Math.ceil(totalItems / requestSize) || 1);
              setTotalElements(totalItems);
              return;
            }
          }
        } catch (patErr) {
          console.log("Patient directory merge error", patErr);
        }
      }

      setUsers(content);
      setTotalPages(data.totalPages || 0);
      setTotalElements(data.totalElements || 0);
    } catch (err) {
      console.log("Error fetching users", err);
      // Fallback for PATIENT filter if user query fails
      if (filter === "PATIENT") {
        try {
          const patientList = await getAllPatients(search, selectedHospitalId);
          if (patientList && patientList.length > 0) {
            const startIndex = pageNum * PAGE_SIZE;
            const pagedPatients = patientList.slice(startIndex, startIndex + PAGE_SIZE);
            const patUsers = pagedPatients.map((pat) => {
              const [firstName = "Patient", ...lastParts] = (pat.accountName || "").split(" ");
              return {
                id: pat.accountId || pat.id,
                firstName: firstName || "Patient",
                lastName: lastParts.join(" ") || "",
                email: (pat as any).email || `${(pat.accountName || "patient").toLowerCase().replace(/[^a-z0-9]/g, "")}@healthnexus.org`,
                phoneNumber: pat.phoneNumber || pat.emergencyContactPhone,
                role: "PATIENT",
                isActive: pat.status === "ACTIVE",
              };
            });
            setUsers(patUsers);
            setTotalPages(Math.ceil(patientList.length / PAGE_SIZE) || 1);
            setTotalElements(patientList.length);
            return;
          }
        } catch (innerPatErr) {
          console.log("Patient fallback also failed", innerPatErr);
        }
      }
      // Fallback for DOCTOR filter if user query fails
      if (filter === "DOCTOR") {
        try {
          const docData = await getAllDoctors(search, pageNum, PAGE_SIZE);
          if (docData.content) {
            const docUsers = docData.content.map((doc) => {
              const [firstName = "Dr.", ...lastParts] = (doc.accountName || "").split(" ");
              return {
                id: doc.accountId || doc.id,
                doctorId: doc.id,
                firstName,
                lastName: lastParts.join(" ") || "Doctor",
                email: (doc as any).email || `${(doc.accountName || "doctor").toLowerCase().replace(/[^a-z0-9]/g, "")}@healthnexus.org`,
                phoneNumber: (doc as any).phoneNumber || (doc as any).contactNumber,
                role: "DOCTOR",
                isActive: doc.status === "ACTIVE",
                doctorDetails: doc,
              };
            });
            setUsers(docUsers);
            setTotalPages(docData.totalPages || 1);
            setTotalElements(docData.totalElements || docUsers.length);
            return;
          }
        } catch (innerDocErr) {
          console.log("Doctor fallback also failed", innerDocErr);
        }
      }
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      void fetchUsers(searchQuery, page, activeFilter);
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [page, activeFilter, searchQuery, selectedHospitalId]);

  const handleToggleBlock = async (user: UserResponse) => {
    const isCurrentlyActive = user.isActive;

    try {
      await toggleUserBlock(user.id, isCurrentlyActive || false);

      Toast.show({
        type: "success",
        text1: "Success",
        text2: `User ${isCurrentlyActive ? "blocked" : "unblocked"}`,
      });

      void fetchUsers(searchQuery, page, activeFilter);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Failed",
        text2: err.message,
      });
    }
  };

  const openVerifyModal = (doctor: DoctorResponse) => {
    setSelectedDoctor(doctor);
    setDoctorStep(1);
    setVerifyLicense(doctor.licenseVerified ?? false);
    setVerifyDegree(doctor.degreeVerified ?? false);
    setVerifySpecialization(doctor.specializationVerified ?? false);
    setVerificationStatus(doctor.verificationStatus || "PENDING");
    setVerificationRemarks(doctor.verificationRemarks || "");
    setShowRejectLicense(false);
    setRejectLicenseRemarks("");
    setShowDoctorModal(true);
  };

  const handleDoctorStatus = async (doctor: DoctorResponse, status: DoctorStatus) => {
    try {
      setSavingDoctor(true);
      await updateDoctorStatus(doctor.id, { status });
      Toast.show({
        type: "success",
        text1: "Doctor Status Updated",
        text2: `Doctor status changed to ${status}.`,
      });
      setSelectedDoctor(selectedDoctor?.id === doctor.id ? { ...selectedDoctor, status } : selectedDoctor);
      await fetchUsers(searchQuery, page, activeFilter);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Status Update Failed",
        text2: err?.response?.data?.message || err?.message || "Unable to update doctor status.",
      });
    } finally {
      setSavingDoctor(false);
    }
  };

  const handleUpdateVerification = async () => {
    if (!selectedDoctor) return;

    if (verificationStatus === "APPROVED") {
      if (!verifyLicense || !verifyDegree || !verifySpecialization) {
        Toast.show({
          type: "error",
          text1: "Cannot Approve Doctor",
          text2: "License, degree and specialization must all be verified.",
        });
        return;
      }
    }

    if (verificationStatus === "REJECTED" && !verificationRemarks.trim()) {
      Toast.show({
        type: "error",
        text1: "Rejection Reason Required",
        text2: "Please provide a reason for rejecting the doctor.",
      });
      return;
    }

    try {
      setSavingDoctor(true);
      await updateDoctorVerification(selectedDoctor.id, {
        verificationStatus,
        licenseVerified: verifyLicense,
        degreeVerified: verifyDegree,
        specializationVerified: verifySpecialization,
        verificationRemarks: verificationRemarks.trim() || undefined,
      });

      const updatedDoctor: DoctorResponse = {
        ...selectedDoctor,
        verificationStatus,
        licenseVerified: verifyLicense,
        degreeVerified: verifyDegree,
        specializationVerified: verifySpecialization,
        verificationRemarks: verificationRemarks.trim() || undefined,
        status: verificationStatus === "APPROVED" ? "ACTIVE" : selectedDoctor.status,
      };

      setSelectedDoctor(updatedDoctor);

      Toast.show({
        type: "success",
        text1: "Verification Updated",
        text2: verificationStatus === "APPROVED" ? "Doctor approved successfully." : verificationStatus === "REJECTED" ? "Doctor rejected successfully." : "Verification progress saved.",
      });

      setShowDoctorModal(false);
      await fetchUsers(searchQuery, page, activeFilter);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Verification Failed",
        text2: err?.response?.data?.message || err?.message || "Unable to update doctor verification.",
      });
    } finally {
      setSavingDoctor(false);
    }
  };

  const handleDoctorStepNext = () => {
    if (doctorStep === 1 && !verifyLicense) {
      Toast.show({ type: "error", text1: "Validation", text2: "Please verify the license to proceed." });
      return;
    }
    if (doctorStep === 2 && !verifyDegree) {
      Toast.show({ type: "error", text1: "Validation", text2: "Please verify the degree to proceed." });
      return;
    }
    if (doctorStep === 3 && !verifySpecialization) {
      Toast.show({ type: "error", text1: "Validation", text2: "Please verify specialization to proceed." });
      return;
    }
    setDoctorStep(doctorStep + 1);
  };

  const displayedUsers = users;
  const computedTotalPages = totalPages;
  const computedTotalElements = totalElements;

  const getInitials = (firstName?: string, lastName?: string) => {
    const f = firstName ? firstName.charAt(0).toUpperCase() : "";
    const l = lastName ? lastName.charAt(0).toUpperCase() : "";
    return f + l || "U";
  };

  const renderHeader = () => (
    <>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>User Management</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: 15 }}
        contentContainerStyle={{ gap: 10 }}
      >
        {["ALL", "PATIENT", "DOCTOR", "RECEPTIONIST"].map((filter) => (
          <TouchableOpacity
            key={filter}
            style={[styles.filterTab, activeFilter === filter && styles.filterTabActive]}
            onPress={() => {
              setActiveFilter(filter as any);
              setPage(0);
            }}
          >
            <Text style={[styles.filterText, activeFilter === filter && styles.filterTextActive]}>
              {filter === "ALL" ? "All Users" : filter.charAt(0) + filter.slice(1).toLowerCase() + "s"}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <SearchBar
        value={searchQuery}
        onChangeText={(text) => {
          setSearchQuery(text);
          setPage(0);
        }}
        placeholder="Search users by name or email..."
      />
    </>
  );

  const renderEmptyState = () => {
    if (loading) {
      return (
        <LoadingIndicator
          message="Loading User Accounts..."
          color={AdminTheme.primary}
          variant="all"
        />
      );
    }
    if (error) {
      return (
        <View style={styles.center}>
          <Text style={{ color: AdminTheme.danger, marginBottom: 12 }}>
            Failed to load users
          </Text>
          <TouchableOpacity
            onPress={() => void fetchUsers(searchQuery, page, activeFilter)}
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
      );
    }
    return (
      <View style={styles.emptyState}>
        <Ionicons name={activeFilter === "DOCTOR" ? "medkit-outline" : "people-outline"} size={36} color={AdminTheme.textSecondary} />
        <Text style={styles.emptyStateText}>
          {activeFilter === "DOCTOR"
            ? "No doctors found matching criteria."
            : "No users found matching criteria."}
        </Text>
      </View>
    );
  };

  const renderFooter = () => {
    if (loading || displayedUsers.length === 0) return null;
    return (
      <PaginationControls
        currentPage={page}
        totalPages={computedTotalPages}
        totalElements={computedTotalElements}
        onPageChange={setPage}
      />
    );
  };

  const renderItem = ({ item: u }: { item: UserResponse }) => {
    const roleUpper = (u.role || "UNKNOWN").toUpperCase();
    const isDoctor = roleUpper === "DOCTOR";
    const isActive = u.isActive !== false;
    const statusText = isActive ? "ACTIVE" : "BLOCKED";
    const fullName = [u.firstName, u.middleName, u.lastName]
      .filter((value) => value && value.trim())
      .join(" ") || "User Account";
    const initials = getInitials(u.firstName, u.lastName);

    let roleBg = "#F1F5F9";
    let roleColor = "#475569";
    let roleIcon = "person-outline";

    if (roleUpper === "PATIENT") {
      roleBg = "#E0F2FE";
      roleColor = "#0284C7";
      roleIcon = "heart-outline";
    } else if (roleUpper === "DOCTOR") {
      roleBg = "#F5F3FF";
      roleColor = "#7C3AED";
      roleIcon = "medkit-outline";
    } else if (roleUpper === "RECEPTIONIST") {
      roleBg = "#ECFDF5";
      roleColor = "#059669";
      roleIcon = "briefcase-outline";
    } else if (roleUpper.includes("ADMIN")) {
      roleBg = "#FEF2F2";
      roleColor = "#EF4444";
      roleIcon = "shield-checkmark-outline";
    }

    return (
      <View
        style={[
          styles.listItem,
          {
            borderLeftColor: roleColor,
            borderLeftWidth: 4,
          },
        ]}
      >
        <View style={styles.listItemMainRow}>
          {/* Avatar Icon Circle */}
          <View style={[styles.avatarBox, { backgroundColor: roleBg }]}>
            <Text style={[styles.avatarText, { color: roleColor }]}>{initials}</Text>
          </View>

          {/* User Details */}
          <View style={styles.listItemContent}>
            <View style={styles.titleRoleRow}>
              <Text style={styles.listItemTitle} numberOfLines={1}>
                {fullName}
              </Text>
              <View style={[styles.roleBadge, { backgroundColor: roleBg }]}>
                <Ionicons name={roleIcon as any} size={11} color={roleColor} />
                <Text style={[styles.roleBadgeText, { color: roleColor }]}>{roleUpper}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="mail-outline" size={13} color="#64748B" />
              <Text style={styles.listItemSubtitle} numberOfLines={1}>{u.email}</Text>
            </View>

            {u.phoneNumber ? (
              <View style={styles.infoRow}>
                <Ionicons name="call-outline" size={13} color="#64748B" />
                <Text style={styles.listItemSubtitle}>{u.phoneNumber}</Text>
              </View>
            ) : null}

            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
              <View style={[styles.statusBadge, { backgroundColor: isActive ? "#D1FAE5" : "#FEE2E2" }]}>
                <View style={[styles.statusDot, { backgroundColor: isActive ? "#059669" : "#DC2626" }]} />
                <Text style={[styles.statusBadgeText, { color: isActive ? "#065F46" : "#991B1B" }]}>
                  {statusText}
                </Text>
              </View>
              {isDoctor && (u.doctorDetails?.verificationStatus || (u as any).verificationStatus) && (
                <View style={[styles.statusBadge, { backgroundColor: "#EDE9FE" }]}>
                  <Text style={[styles.statusBadgeText, { color: "#7C3AED" }]}>
                    {u.doctorDetails?.verificationStatus || (u as any).verificationStatus}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.listItemActions}>
            {isDoctor && (
              <TouchableOpacity
                onPress={() => {
                  const doc: DoctorResponse = u.doctorDetails || {
                    id: (u as any).doctorId || u.id,
                    accountId: u.id,
                    accountName: fullName,
                    status: isActive ? "ACTIVE" : "INACTIVE",
                    verificationStatus: (u as any).verificationStatus || "PENDING",
                    specialization: (u as any).specialization || "General Medicine",
                    licenseNumber: (u as any).licenseNumber || "N/A",
                  };
                  openVerifyModal(doc);
                }}
                style={styles.verifyDoctorBtn}
                activeOpacity={0.8}
              >
                <Ionicons name="shield-checkmark-outline" size={13} color="#0F766E" />
                <Text style={styles.verifyDoctorBtnText}>Doctor Info</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={() => void handleToggleBlock(u)}
              style={[styles.actionBtn, isActive ? styles.btnBlock : styles.btnUnblock]}
              activeOpacity={0.8}
            >
              <Ionicons name={isActive ? "ban" : "checkmark-circle"} size={14} color="#fff" />
              <Text style={styles.actionBtnText}>{isActive ? "Block" : "Unblock"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={displayedUsers}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmptyState}
        contentContainerStyle={{ paddingBottom: 120, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
      />

      {/* Doctor Verification / Management Modal */}
      <Modal
        visible={showDoctorModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDoctorModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalTitle}>
                  {doctorStep === 1
                    ? "Step 1: Verify License"
                    : doctorStep === 2
                      ? "Step 2: Verify Degree"
                      : doctorStep === 3
                        ? "Step 3: Check Specialization"
                        : "Step 4: Final Status"}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {selectedDoctor?.accountName || "Doctor"}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowDoctorModal(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Stepper Progress */}
            <View style={styles.progressContainer}>
              {[1, 2, 3, 4].map((s) => {
                const isStepCompleted =
                  s === 1
                    ? verifyLicense
                    : s === 2
                      ? verifyDegree
                      : s === 3
                        ? verifySpecialization
                        : verificationStatus === "APPROVED";

                const isCurrentOrPast = doctorStep >= s || isStepCompleted;

                return (
                  <View key={s} style={styles.progressStep}>
                    <TouchableOpacity
                      onPress={() => setDoctorStep(s)}
                      activeOpacity={0.8}
                      style={[
                        styles.progressCircle,
                        isCurrentOrPast && styles.progressCircleActive,
                        isStepCompleted && { backgroundColor: "#10B981", borderColor: "#10B981" },
                      ]}
                    >
                      {isStepCompleted || doctorStep > s ? (
                        <Ionicons name="checkmark" size={14} color="#FFF" />
                      ) : (
                        <Text style={[styles.progressStepText, isCurrentOrPast && styles.progressStepTextActive]}>
                          {s}
                        </Text>
                      )}
                    </TouchableOpacity>
                    {s < 4 && (
                      <View style={[styles.progressLine, (doctorStep > s || isStepCompleted) && styles.progressLineActive]} />
                    )}
                  </View>
                );
              })}
            </View>

            <ScrollView style={{ maxHeight: 420 }}>
              {selectedDoctor && (
                <View style={styles.detailsCard}>
                  <Text style={styles.detailsTitle}>Doctor Profile</Text>
                  <Text style={styles.detailText}>Name: {selectedDoctor.accountName || "N/A"}</Text>
                  <Text style={styles.detailText}>Specialization: {selectedDoctor.specialization || "General"}</Text>
                  <Text style={styles.detailText}>Hospital: {selectedDoctor.hospitalName || "Active Hospital"}</Text>
                  <Text style={styles.detailText}>License: {selectedDoctor.licenseNumber || "N/A"}</Text>
                  <Text style={styles.detailText}>Account Status: {verificationStatus === "APPROVED" ? "ACTIVE" : selectedDoctor.status || "ACTIVE"}</Text>
                  <Text style={styles.detailText}>Verification: {verificationStatus || selectedDoctor.verificationStatus || "PENDING"}</Text>
                </View>
              )}

              {/* Step 1: License */}
              {doctorStep === 1 && (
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
                    <Text style={styles.checkboxLabel}>I confirm the license is valid</Text>
                  </TouchableOpacity>

                  {!showRejectLicense ? (
                    <TouchableOpacity
                      style={styles.rejectLicenseBtn}
                      onPress={() => setShowRejectLicense(true)}
                    >
                      <Ionicons name="close-circle-outline" size={20} color={AdminTheme.danger} />
                      <Text style={styles.rejectLicenseBtnText}>Reject License</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.rejectLicenseCard}>
                      <View style={styles.rejectLicenseCardHeader}>
                        <View style={styles.rejectLicenseCardHeaderLeft}>
                          <Ionicons name="warning-outline" size={18} color={AdminTheme.danger} />
                          <Text style={styles.rejectLicenseCardTitle}>Reject License</Text>
                        </View>
                        <TouchableOpacity onPress={() => setShowRejectLicense(false)}>
                          <Ionicons name="close" size={20} color="#94A3B8" />
                        </TouchableOpacity>
                      </View>
                      <TextInput
                        value={rejectLicenseRemarks}
                        onChangeText={setRejectLicenseRemarks}
                        placeholder="Reason for rejecting license..."
                        multiline
                        style={styles.rejectLicenseInput}
                      />
                      <TouchableOpacity
                        disabled={rejectingLicense}
                        style={styles.confirmRejectBtn}
                        onPress={async () => {
                          if (!rejectLicenseRemarks.trim() || !selectedDoctor) return;
                          try {
                            setRejectingLicense(true);
                            await updateDoctorVerification(selectedDoctor.id, {
                              verificationStatus: "REJECTED",
                              licenseVerified: false,
                              degreeVerified: verifyDegree,
                              specializationVerified: verifySpecialization,
                              verificationRemarks: rejectLicenseRemarks.trim(),
                            });
                            Toast.show({ type: "success", text1: "License Rejected" });
                            setShowDoctorModal(false);
                            await fetchUsers(searchQuery, page, activeFilter);
                          } catch {
                            Toast.show({ type: "error", text1: "Rejection Failed" });
                          } finally {
                            setRejectingLicense(false);
                          }
                        }}
                      >
                        <Text style={styles.confirmRejectBtnText}>Confirm Rejection</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {/* Step 2: Degree */}
              {doctorStep === 2 && (
                <TouchableOpacity
                  style={styles.checkboxRow}
                  onPress={() => setVerifyDegree(!verifyDegree)}
                >
                  <Ionicons
                    name={verifyDegree ? "checkbox" : "square-outline"}
                    size={24}
                    color={verifyDegree ? "#10B981" : "#94A3B8"}
                  />
                  <Text style={styles.checkboxLabel}>I confirm the degree is verified</Text>
                </TouchableOpacity>
              )}

              {/* Step 3: Specialization */}
              {doctorStep === 3 && (
                <TouchableOpacity
                  style={styles.checkboxRow}
                  onPress={() => setVerifySpecialization(!verifySpecialization)}
                >
                  <Ionicons
                    name={verifySpecialization ? "checkbox" : "square-outline"}
                    size={24}
                    color={verifySpecialization ? "#10B981" : "#94A3B8"}
                  />
                  <Text style={styles.checkboxLabel}>I confirm specialization matches</Text>
                </TouchableOpacity>
              )}

              {/* Step 4: Final Decision */}
              {doctorStep === 4 && (
                <View>
                  <Text style={styles.sectionLabel}>Verification Decision</Text>
                  <View style={styles.statusButtonsRow}>
                    <TouchableOpacity
                      style={[
                        styles.bigActionBtn,
                        verificationStatus === "APPROVED"
                          ? { backgroundColor: AdminTheme.success }
                          : { backgroundColor: AdminTheme.surfaceAlt, borderWidth: 1, borderColor: AdminTheme.border },
                      ]}
                      onPress={() => setVerificationStatus("APPROVED")}
                    >
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={22}
                        color={verificationStatus === "APPROVED" ? "#FFF" : AdminTheme.success}
                      />
                      <Text style={[styles.bigActionBtnText, { color: verificationStatus === "APPROVED" ? "#FFF" : AdminTheme.textPrimary }]}>
                        Approve
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.bigActionBtn,
                        verificationStatus === "REJECTED"
                          ? { backgroundColor: AdminTheme.danger }
                          : { backgroundColor: AdminTheme.surfaceAlt, borderWidth: 1, borderColor: AdminTheme.border },
                      ]}
                      onPress={() => setVerificationStatus("REJECTED")}
                    >
                      <Ionicons
                        name="close-circle-outline"
                        size={22}
                        color={verificationStatus === "REJECTED" ? "#FFF" : AdminTheme.danger}
                      />
                      <Text style={[styles.bigActionBtnText, { color: verificationStatus === "REJECTED" ? "#FFF" : AdminTheme.textPrimary }]}>
                        Reject
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.sectionLabel}>Verification Remarks</Text>
                  <TextInput
                    value={verificationRemarks}
                    onChangeText={setVerificationRemarks}
                    placeholder="Remarks or reason..."
                    multiline
                    numberOfLines={3}
                    style={styles.remarksInput}
                  />

                  {/* Account Status */}
                  {selectedDoctor?.verificationStatus === "APPROVED" && (
                    <>
                      <Text style={styles.sectionLabel}>Doctor Account Status</Text>
                      <View style={styles.doctorStatusRow}>
                        <TouchableOpacity
                          disabled={savingDoctor}
                          onPress={() => selectedDoctor && handleDoctorStatus(selectedDoctor, "ACTIVE")}
                          style={[styles.doctorStatusButton, selectedDoctor?.status === "ACTIVE" && styles.activeStatusButton]}
                        >
                          <Text style={[styles.doctorStatusButtonText, selectedDoctor?.status === "ACTIVE" && styles.activeStatusButtonText]}>Active</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          disabled={savingDoctor}
                          onPress={() => selectedDoctor && handleDoctorStatus(selectedDoctor, "INACTIVE")}
                          style={[styles.doctorStatusButton, selectedDoctor?.status === "INACTIVE" && styles.inactiveStatusButton]}
                        >
                          <Text style={[styles.doctorStatusButtonText, selectedDoctor?.status === "INACTIVE" && styles.inactiveStatusButtonText]}>Inactive</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          disabled={savingDoctor}
                          onPress={() => selectedDoctor && handleDoctorStatus(selectedDoctor, "SUSPENDED")}
                          style={[styles.doctorStatusButton, selectedDoctor?.status === "SUSPENDED" && styles.suspendedStatusButton]}
                        >
                          <Text style={[styles.doctorStatusButtonText, selectedDoctor?.status === "SUSPENDED" && styles.suspendedStatusButtonText]}>Suspend</Text>
                        </TouchableOpacity>
                      </View>
                    </>
                  )}
                </View>
              )}

              {/* Modal Actions */}
              <View style={styles.modalActionRow}>
                {doctorStep > 1 ? (
                  <TouchableOpacity onPress={() => setDoctorStep(doctorStep - 1)} style={styles.modalCancelBtn}>
                    <Text style={styles.modalCancelText}>Back</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity onPress={() => setShowDoctorModal(false)} style={styles.modalCancelBtn}>
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                )}

                {doctorStep < 4 ? (
                  <PrimaryButton title="Next" onPress={handleDoctorStepNext} style={{ paddingHorizontal: 20 }} />
                ) : (
                  <PrimaryButton
                    title={verificationStatus === "APPROVED" ? "Approve Doctor" : verificationStatus === "REJECTED" ? "Reject Doctor" : "Save Verification"}
                    onPress={handleUpdateVerification}
                    loading={savingDoctor}
                    style={{ paddingHorizontal: 20 }}
                  />
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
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
  filterTab: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: AdminTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },
  filterTabActive: {
    backgroundColor: AdminTheme.primary,
    borderColor: AdminTheme.primary,
  },
  filterText: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    fontWeight: "600",
  },
  filterTextActive: {
    color: "#fff",
    fontWeight: "bold",
  },
  emptyState: {
    padding: 30,
    alignItems: "center",
    backgroundColor: AdminTheme.surfaceAlt,
    borderRadius: 12,
    marginTop: 10,
  },
  emptyStateText: {
    color: AdminTheme.textSecondary,
    fontSize: 14,
  },
  listItem: {
    backgroundColor: AdminTheme.surface,
    padding: 16,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },
  listItemMainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    fontSize: 15,
    fontWeight: "bold",
  },
  listItemContent: {
    flex: 1,
  },
  titleRoleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
  },
  listItemTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 2,
  },
  listItemSubtitle: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  listItemActions: {
    justifyContent: "center",
    alignItems: "flex-end",
    gap: 8,
  },
  verifyDoctorBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0FDFA",
    borderWidth: 1,
    borderColor: "#0F766E",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: AdminTheme.borderRadius.pill,
    gap: 5,
  },
  verifyDoctorBtnText: {
    color: "#0F766E",
    fontSize: 12,
    fontWeight: "700",
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: AdminTheme.borderRadius.pill,
    gap: 6,
  },
  btnBlock: {
    backgroundColor: AdminTheme.danger,
  },
  btnUnblock: {
    backgroundColor: AdminTheme.success,
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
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