import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { Picker } from "@react-native-picker/picker";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { getUserSession } from "../../src/storage/AuthStorage";
import DeleteProfileButton from "../../src/components/buttons/DeleteProfileButton";
import CustomDatePicker from "../../src/components/inputs/CustomDatePicker";
import {
  getReceptionistByAccountId,
  ReceptionistResponse,
  createReceptionistProfile,
  updateReceptionistProfile,
} from "../../src/services/ReceptionistService";
import {
  getAllHospitals,
  HospitalResponse,
} from "../../src/services/HospitalService";
import {
  getDepartmentsByHospital,
  DepartmentResponse,
} from "../../src/services/DepartmentService";
import {
  getAllDoctors,
  DoctorResponse,
} from "../../src/services/DoctorService";
import {
  getAllPatients,
  PatientResponse,
  deletePatient,
} from "../../src/services/PatientService";
import {
  getTodayQueueByDoctor,
  QueueResponse,
  checkIn,
} from "../../src/services/QueueService";
import {
  createAppointment,
  getAllAppointments,
  getTodayAppointments,
  AppointmentResponse,
  deleteAppointment,
} from "../../src/services/AppointmentService";
import PaginationControls from "../../src/components/ui/PaginationControls";
import CustomInput from "../../src/components/inputs/CustomInput";
import PrimaryButton from "../../src/components/buttons/PrimaryButton";

export default function ReceptionistHomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isTablet = width >= 768;
  const horizontalPadding = isTablet ? 28 : isCompact ? 14 : 20;

  const [sessionUser, setSessionUser] = useState<any>(null);
  const [profile, setProfile] = useState<ReceptionistResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [needsProfile, setNeedsProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [hospitals, setHospitals] = useState<HospitalResponse[]>([]);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);

  const [selectedHospitalIdProfile, setSelectedHospitalIdProfile] =
    useState("");
  const [selectedDepartmentIdProfile, setSelectedDepartmentIdProfile] =
    useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [shift, setShift] = useState("MORNING");
  const [joiningDate, setJoiningDate] = useState("");

  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [doctorDropdownOpen, setDoctorDropdownOpen] = useState(false);
  const [openModalDropdown, setOpenModalDropdown] = useState<string | null>(
    null,
  );

  const renderContainedDropdown = (
    key: string,
    selectedValue: string,
    placeholder: string,
    options: { label: string; value: string }[],
    onSelect: (val: string) => void,
    emptyText = "No options available",
  ) => {
    const isOpen = openModalDropdown === key;
    const selectedLabel =
      options.find((o) => o.value === selectedValue)?.label || placeholder;
    return (
      <View>
        <TouchableOpacity
          onPress={() => setOpenModalDropdown(isOpen ? null : key)}
          activeOpacity={0.75}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            borderWidth: 1,
            borderColor: "#CBD5E1",
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 12,
            backgroundColor: "#FFFFFF",
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              fontSize: 14,
              color: selectedValue ? "#0F172A" : "#64748B",
            }}
          >
            {selectedLabel}
          </Text>
          <Ionicons
            name={isOpen ? "chevron-up" : "chevron-down"}
            size={18}
            color="#64748B"
          />
        </TouchableOpacity>
        {isOpen && (
          <View
            style={{
              marginTop: 4,
              borderWidth: 1,
              borderColor: "#CBD5E1",
              borderRadius: 12,
              backgroundColor: "#F8FAFC",
              maxHeight: 170,
              overflow: "hidden",
            }}
          >
            <ScrollView nestedScrollEnabled>
              {options.length === 0 ? (
                <Text style={{ padding: 12, fontSize: 13, color: "#64748B" }}>
                  {emptyText}
                </Text>
              ) : (
                options.map((opt) => {
                  const selected = opt.value === selectedValue;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => {
                        setOpenModalDropdown(null);
                        onSelect(opt.value);
                      }}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 10,
                        backgroundColor: selected ? "#EDE9FE" : "transparent",
                        borderBottomWidth: 1,
                        borderBottomColor: "#E2E8F0",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 14,
                          color: selected ? "#6D28D9" : "#0F172A",
                          fontWeight: selected ? "600" : "400",
                        }}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        )}
      </View>
    );
  };
  const [selectedDoctorQueue, setSelectedDoctorQueue] = useState<
    QueueResponse[]
  >([]);
  const [todayAppointments, setTodayAppointments] = useState<
    AppointmentResponse[]
  >([]);
  const [historyAppointments, setHistoryAppointments] = useState<
    AppointmentResponse[]
  >([]);
  const [historyPage, setHistoryPage] = useState(0);
  const HISTORY_PAGE_SIZE = 5;

  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingPatientId, setBookingPatientId] = useState("");
  const [bookingDoctorId, setBookingDoctorId] = useState("");
  const [bookingDate, setBookingDate] = useState("");
  const [bookingTime, setBookingTime] = useState("");
  const [bookingReason, setBookingReason] = useState("");
  const [appointmentType, setAppointmentType] = useState("WALK_IN");
  const [bookingLoading, setBookingLoading] = useState(false);

  // Edit profile state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editEmployeeCode, setEditEmployeeCode] = useState("");
  const [editShift, setEditShift] = useState("MORNING");
  const [editJoiningDate, setEditJoiningDate] = useState("");
  const [editHospitalId, setEditHospitalId] = useState("");
  const [editDepartmentId, setEditDepartmentId] = useState("");
  const [editDepartments, setEditDepartments] = useState<DepartmentResponse[]>(
    [],
  );
  const [savingEdit, setSavingEdit] = useState(false);
  const [cancellingApptId, setCancellingApptId] = useState<string | null>(null);

  const handleLogout = () => {
    router.push("/logout?role=receptionist");
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const session = await getUserSession();
      if (
        !session ||
        !session.token ||
        (session.role || "").toUpperCase() !== "RECEPTIONIST"
      ) {
        router.replace("/select-portal");
        return;
      }
      setSessionUser(session);

      if (session?.id) {
        try {
          const foundProfile = await getReceptionistByAccountId(session.id);
          setProfile(foundProfile);
          setNeedsProfile(false);
        } catch (err: any) {
          if (err?.response?.status === 404) {
            setNeedsProfile(true);
            const data = await getAllHospitals();
            setHospitals(data.content);
            if (data.content.length > 0) {
              setSelectedHospitalIdProfile(data.content[0].id);
            }
          } else {
            throw err;
          }
        }
      }

      const docList = await getAllDoctors();
      setDoctors(docList.content);

      const patList = await getAllPatients();
      setPatients(patList);

      if (docList.content.length > 0) {
        setSelectedDoctorId(docList.content[0].id);
        const q = await getTodayQueueByDoctor(docList.content[0].id);
        setSelectedDoctorQueue(q);
      }

      const appts = await getTodayAppointments();
      setTodayAppointments(appts);
      try {
        const allAppts = await getAllAppointments();
        setHistoryAppointments(Array.isArray(allAppts) ? allAppts : []);
      } catch {
        setHistoryAppointments(appts || []);
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error loading reception workspace",
        text2: err?.message || "Failed to fetch directory details",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDoctorChange = async (doctorId: string) => {
    setSelectedDoctorId(doctorId);
    if (!doctorId) {
      setSelectedDoctorQueue([]);
      return;
    }
    try {
      const q = await getTodayQueueByDoctor(doctorId);
      setSelectedDoctorQueue(q);
    } catch {
      setSelectedDoctorQueue([]);
    }
  };

  const handleCheckIn = async (appointmentId: string) => {
    try {
      setLoading(true);
      await checkIn({ appointmentId });
      Toast.show({
        type: "success",
        text1: "Check-in Successful",
        text2: "Patient added to the waiting queue.",
      });
      // Refresh data
      const appts = await getTodayAppointments();
      setTodayAppointments(appts);
      try {
        const allAppts = await getAllAppointments();
        setHistoryAppointments(Array.isArray(allAppts) ? allAppts : []);
      } catch {
        setHistoryAppointments(appts || []);
      }
      if (selectedDoctorId) {
        const q = await getTodayQueueByDoctor(selectedDoctorId);
        setSelectedDoctorQueue(q);
      }
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Check-in Failed",
        text2:
          error.response?.data?.message ||
          error.message ||
          "Failed to check in.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCorruptedPatient = async (id: string) => {
    try {
      setBookingLoading(true);
      await deletePatient(id);
      Toast.show({
        type: "success",
        text1: "Patient Deleted",
        text2: "Corrupted patient record removed.",
      });
      setBookingPatientId("");
      const patList = await getAllPatients();
      setPatients(patList);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: err?.message || "Failed to delete patient",
      });
    } finally {
      setBookingLoading(false);
    }
  };

  const handleCreateAppointment = async () => {
    if (!bookingPatientId) {
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: "Please select a patient.",
      });
      return;
    }
    if (!bookingDoctorId) {
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: "Please select a doctor.",
      });
      return;
    }
    if (!bookingDate) {
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: "Please select an appointment date.",
      });
      return;
    }
    if (!bookingTime) {
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: "Please select an appointment time.",
      });
      return;
    }

    try {
      setBookingLoading(true);
      const selectedDoc = doctors.find((d) => d.id === bookingDoctorId);

      let dateFormatted = bookingDate;
      if (bookingDate.includes("-")) {
        const parts = bookingDate.split("-");
        if (parts.length === 3) {
          const y = parts[0];
          const m = parts[1].padStart(2, "0");
          const d = parts[2].padStart(2, "0");
          dateFormatted = `${y}-${m}-${d}`;
        }
      }

      let timeFormatted = bookingTime;
      if (bookingTime.includes(":")) {
        const parts = bookingTime.split(":");
        if (parts.length >= 2) {
          const h = parts[0].padStart(2, "0");
          const m = parts[1].padStart(2, "0");
          timeFormatted = `${h}:${m}`;
        }
      }

      await createAppointment({
        patientId: bookingPatientId,
        doctorId: bookingDoctorId,
        hospitalId: selectedDoc?.hospitalId || profile?.hospitalId || undefined,
        departmentId:
          selectedDoc?.departmentId || profile?.departmentId || undefined,
        appointmentDate: dateFormatted,
        appointmentTime: timeFormatted,
        appointmentType: appointmentType,
        remarks: bookingReason,
      });

      Toast.show({
        type: "success",
        text1: "Appointment Scheduled",
        text2: "Walk-in appointment registered successfully!",
      });

      setShowBookingModal(false);
      setBookingPatientId("");
      setBookingDoctorId("");
      setBookingDate("");
      setBookingTime("");
      setBookingReason("");

      if (selectedDoctorId) {
        handleDoctorChange(selectedDoctorId);
      }
    } catch (error: any) {
      let errorMsg =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to schedule appointment.";
      if (
        typeof errorMsg === "string" &&
        errorMsg.includes("<!DOCTYPE html>")
      ) {
        errorMsg = "Internal Server Error. Please check backend logs.";
      }
      Toast.show({
        type: "error",
        text1: "Booking Failed",
        text2: errorMsg,
      });
    } finally {
      setBookingLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const fetchDepts = async () => {
      if (selectedHospitalIdProfile) {
        try {
          const depts = await getDepartmentsByHospital(
            selectedHospitalIdProfile,
          );
          setDepartments(depts);
          if (depts.length > 0) {
            setSelectedDepartmentIdProfile(depts[0].id);
          } else {
            setSelectedDepartmentIdProfile("");
          }
        } catch (err) {
          console.error(err);
        }
      }
    };
    fetchDepts();
  }, [selectedHospitalIdProfile]);

  const handleSaveProfile = async () => {
    try {
      setSavingProfile(true);
      if (!selectedHospitalIdProfile) {
        Toast.show({
          type: "error",
          text1: "Validation Error",
          text2: "Please select a hospital.",
        });
        return;
      }
      if (!selectedDepartmentIdProfile) {
        Toast.show({
          type: "error",
          text1: "Validation Error",
          text2: "Please select a department.",
        });
        return;
      }
      if (!employeeCode || !employeeCode.trim()) {
        Toast.show({
          type: "error",
          text1: "Validation Error",
          text2: "Please enter your employee code.",
        });
        return;
      }
      if (!joiningDate || !joiningDate.trim()) {
        Toast.show({
          type: "error",
          text1: "Validation Error",
          text2: "Please enter your joining date.",
        });
        return;
      }
      let dateFormatted = joiningDate.trim();
      if (dateFormatted.includes("-")) {
        const parts = dateFormatted.split("-");
        if (parts.length === 3) {
          const y = parts[0];
          const m = parts[1].padStart(2, "0");
          const d = parts[2].padStart(2, "0");
          dateFormatted = `${y}-${m}-${d}`;
        }
      }

      await createReceptionistProfile({
        accountId: sessionUser.id,
        hospitalId: selectedHospitalIdProfile || undefined,
        departmentId: selectedDepartmentIdProfile || undefined,
        employeeCode: employeeCode.trim(),
        shift: shift,
        joiningDate: dateFormatted,
      });
      Toast.show({ type: "success", text1: "Profile Completed!" });
      loadData();
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error Saving Profile",
        text2: err?.message || "Please try again.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const openEditModal = async () => {
    if (!profile) return;
    setEditEmployeeCode(profile.employeeCode || "");
    setEditShift(profile.shift || "MORNING");
    setEditJoiningDate(profile.joiningDate || "");
    setEditHospitalId(profile.hospitalId || "");
    const allHospitals = await getAllHospitals();
    setHospitals(allHospitals.content);
    if (profile.hospitalId) {
      try {
        const depts = await getDepartmentsByHospital(profile.hospitalId);
        setEditDepartments(depts);
        setEditDepartmentId(
          profile.departmentId || (depts.length > 0 ? depts[0].id : ""),
        );
      } catch {}
    }
    setShowEditModal(true);
  };

  const handleEditProfile = async () => {
    if (!profile) return;
    if (!editEmployeeCode.trim()) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Employee code is required.",
      });
      return;
    }
    try {
      setSavingEdit(true);
      let dateFormatted = editJoiningDate.trim();
      if (dateFormatted.includes("-")) {
        const parts = dateFormatted.split("-");
        if (parts.length === 3) {
          dateFormatted = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
        }
      }
      await updateReceptionistProfile(profile.id, {
        accountId: sessionUser.id,
        hospitalId: editHospitalId || profile.hospitalId,
        departmentId: editDepartmentId || profile.departmentId,
        employeeCode: editEmployeeCode.trim(),
        shift: editShift,
        joiningDate: dateFormatted || profile.joiningDate,
      });
      Toast.show({ type: "success", text1: "Profile Updated!" });
      setShowEditModal(false);
      loadData();
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Update Failed",
        text2:
          err?.response?.data?.message || err?.message || "Please try again.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCancelAppointment = async (apptId: string) => {
    try {
      setCancellingApptId(apptId);
      await deleteAppointment(apptId);
      Toast.show({ type: "success", text1: "Appointment Cancelled" });
      const appts = await getTodayAppointments();
      setTodayAppointments(appts);
      try {
        const allAppts = await getAllAppointments();
        setHistoryAppointments(Array.isArray(allAppts) ? allAppts : []);
      } catch {
        setHistoryAppointments(appts || []);
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Cancel Failed",
        text2:
          err?.response?.data?.message || err?.message || "Failed to cancel.",
      });
    } finally {
      setCancellingApptId(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#C4B5FD" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
      <LinearGradient
        colors={["#F8FAFC", "#F1F5F9", "#F3E8FF"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientContainer}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: horizontalPadding },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                marginBottom: 16,
              }}
            >
              <TouchableOpacity
                onPress={() => router.back()}
                style={styles.iconBtn}
              >
                <Ionicons name="arrow-back" size={20} color="#64748B" />
              </TouchableOpacity>
              <TouchableOpacity onPress={loadData} style={styles.iconBtn}>
                <Ionicons name="refresh" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                width: "100%",
              }}
            >
              <View style={styles.headerInfo}>
                <Text style={styles.portalBadge}>📋 RECEPTION DESK</Text>
                <Text style={styles.welcomeTitle}>
                  {profile ? `${profile.accountName} 📋` : "Receptionist 👋"}
                </Text>
                <Text style={styles.userEmail}>
                  {sessionUser?.email || "reception@healthnexus.com"}
                </Text>
                {profile && (
                  <View style={styles.profileMeta}>
                    <Text style={styles.metaText}>
                      Emp Code: {profile.employeeCode}
                    </Text>
                    <Text style={styles.metaText}>{profile.hospitalName}</Text>
                    <Text style={styles.metaText}>
                      {profile.departmentName}
                    </Text>
                  </View>
                )}
              </View>
              <View style={styles.headerActions}>
                {profile && (
                  <TouchableOpacity
                    style={styles.editProfileBtn}
                    onPress={openEditModal}
                  >
                    <Ionicons name="create-outline" size={14} color="#0F172A" />
                    <Text style={styles.editProfileText}>Edit Profile</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.logoutBtn}
                  onPress={handleLogout}
                  activeOpacity={0.8}
                >
                  <Ionicons name="log-out-outline" size={16} color="#EF4444" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {needsProfile ? (
            <View style={styles.formCard}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 10,
                }}
              >
                <Ionicons name="shield-checkmark" size={24} color="#7C3AED" />
                <Text style={styles.sectionTitle}>
                  Hospital Assignment Pending
                </Text>
              </View>
              <Text style={[styles.emptyText, { marginBottom: 16 }]}>
                Your receptionist account has not been assigned to a hospital
                and department yet. Please contact your Hospital Admin to assign
                your hospital &amp; department permissions from the Admin Portal
                (Users → Receptionists → Assign Hospital).
              </Text>
              <PrimaryButton
                title="Refresh Assignment Status"
                onPress={loadData}
                style={{ marginTop: 8, backgroundColor: "#8B5CF6" }}
              />
            </View>
          ) : (
            <>
              <TouchableOpacity
                style={styles.bookWalkinBtn}
                onPress={() => setShowBookingModal(true)}
                activeOpacity={0.85}
              >
                <Text style={styles.bookWalkinBtnText}>
                  ➕ Book Walk-in Appointment
                </Text>
              </TouchableOpacity>

              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>
                  Today{"'"}s Scheduled Appointments
                </Text>
                {todayAppointments.filter(
                  (a) => a.appointmentStatus === "SCHEDULED",
                ).length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>
                      No appointments pending check-in.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.queueList}>
                    {todayAppointments
                      .filter((a) => a.appointmentStatus === "SCHEDULED")
                      .map((appt) => (
                        <View key={appt.id} style={styles.queueCard}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.apptNum}>
                              Patient ID: {appt.patientId}
                            </Text>
                            <Text
                              style={{
                                fontSize: 13,
                                color: "#64748B",
                                marginTop: 4,
                              }}
                            >
                              Time: {appt.appointmentTime} | Type:{" "}
                              {appt.appointmentType}
                            </Text>
                          </View>
                          <View style={{ flexDirection: "row", gap: 8 }}>
                            <TouchableOpacity
                              style={[
                                styles.editProfileBtn,
                                {
                                  backgroundColor: "rgba(220, 38, 38, 0.1)",
                                  borderColor: "rgba(220, 38, 38, 0.3)",
                                },
                              ]}
                              onPress={() => handleCancelAppointment(appt.id)}
                              disabled={cancellingApptId === appt.id}
                            >
                              {cancellingApptId === appt.id ? (
                                <ActivityIndicator
                                  size="small"
                                  color="#DC2626"
                                />
                              ) : (
                                <Text
                                  style={[
                                    styles.editProfileText,
                                    { color: "#DC2626" },
                                  ]}
                                >
                                  Cancel
                                </Text>
                              )}
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[
                                styles.editProfileBtn,
                                {
                                  backgroundColor: "rgba(13, 110, 253, 0.1)",
                                  borderColor: "rgba(13, 110, 253, 0.3)",
                                },
                              ]}
                              onPress={() => handleCheckIn(appt.id)}
                              disabled={loading}
                            >
                              <Text
                                style={[
                                  styles.editProfileText,
                                  { color: "#0D6EFD" },
                                ]}
                              >
                                Check In
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))}
                  </View>
                )}
              </View>

              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Doctor Queue Monitoring</Text>

                <View style={{ marginBottom: 16 }}>
                  <Text style={styles.fieldLabel}>
                    Select Doctor to View Today{"'"}s Live Queue
                  </Text>
                  <TouchableOpacity
                    onPress={() => setDoctorDropdownOpen((prev) => !prev)}
                    activeOpacity={0.75}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderWidth: 1,
                      borderColor: "#CBD5E1",
                      borderRadius: 12,
                      paddingHorizontal: 14,
                      paddingVertical: 12,
                      backgroundColor: "#FFFFFF",
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        flex: 1,
                        fontSize: 14,
                        color: selectedDoctorId ? "#0F172A" : "#64748B",
                      }}
                    >
                      {selectedDoctorId
                        ? (() => {
                            const doc = doctors.find(
                              (d) => d.id === selectedDoctorId,
                            );
                            return doc
                              ? `Dr. ${doc.accountName} (${doc.specialization})`
                              : "-- Select Doctor --";
                          })()
                        : "-- Select Doctor --"}
                    </Text>
                    <Ionicons
                      name={doctorDropdownOpen ? "chevron-up" : "chevron-down"}
                      size={18}
                      color="#64748B"
                    />
                  </TouchableOpacity>
                  {doctorDropdownOpen && (
                    <View
                      style={{
                        marginTop: 4,
                        borderWidth: 1,
                        borderColor: "#CBD5E1",
                        borderRadius: 12,
                        backgroundColor: "#F8FAFC",
                        maxHeight: 200,
                        overflow: "hidden",
                      }}
                    >
                      <ScrollView nestedScrollEnabled>
                        {doctors.length === 0 ? (
                          <Text
                            style={{
                              padding: 12,
                              fontSize: 13,
                              color: "#64748B",
                            }}
                          >
                            No doctors available for this hospital
                          </Text>
                        ) : (
                          doctors.map((d) => {
                            const selected = d.id === selectedDoctorId;
                            return (
                              <TouchableOpacity
                                key={d.id}
                                onPress={() => {
                                  setDoctorDropdownOpen(false);
                                  handleDoctorChange(d.id);
                                }}
                                style={{
                                  paddingHorizontal: 14,
                                  paddingVertical: 11,
                                  backgroundColor: selected
                                    ? "#EDE9FE"
                                    : "transparent",
                                  borderBottomWidth: 1,
                                  borderBottomColor: "#E2E8F0",
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 14,
                                    color: selected ? "#6D28D9" : "#0F172A",
                                    fontWeight: selected ? "600" : "400",
                                  }}
                                >
                                  Dr. {d.accountName} ({d.specialization})
                                </Text>
                              </TouchableOpacity>
                            );
                          })
                        )}
                      </ScrollView>
                    </View>
                  )}
                </View>

                <View style={styles.queueHeaderRow}>
                  <Text style={styles.queueHeaderTitle}>
                    Active Queue ({selectedDoctorQueue.length})
                  </Text>
                </View>

                {selectedDoctorQueue.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>
                      No patient tokens generated for this doctor today.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.queueList}>
                    {selectedDoctorQueue.map((item) => (
                      <View key={item.id} style={styles.queueCard}>
                        <View style={styles.tokenBox}>
                          <Text style={styles.tokenNum}>
                            {item.tokenNumber}
                          </Text>
                          <Text style={styles.queueNum}>
                            #{item.queueNumber}
                          </Text>
                        </View>
                        <View style={styles.tokenMeta}>
                          <Text style={styles.apptNum}>
                            Appt: {item.appointmentNumber}
                          </Text>
                          <Text style={styles.statusBadge}>
                            {item.queueStatus}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {/* Appointment History (5 per page) */}
              <View style={[styles.sectionCard, { marginTop: 16 }]}>
                <Text style={styles.sectionTitle}>
                  Appointment History ({historyAppointments.length})
                </Text>
                {historyAppointments.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>
                      No appointment history found yet.
                    </Text>
                  </View>
                ) : (
                  <>
                    <View style={{ gap: 10 }}>
                      {historyAppointments
                        .slice(
                          historyPage * HISTORY_PAGE_SIZE,
                          historyPage * HISTORY_PAGE_SIZE + HISTORY_PAGE_SIZE,
                        )
                        .map((item) => (
                          <View
                            key={item.id}
                            style={[
                              styles.queueCard,
                              {
                                flexDirection: "row",
                                justifyContent: "space-between",
                                alignItems: "center",
                                width: "100%",
                                paddingHorizontal: 14,
                                paddingVertical: 12,
                              },
                            ]}
                          >
                            <View style={{ flex: 1, alignItems: "flex-start", paddingRight: 12 }}>
                              <Text style={[styles.apptNum, { textAlign: "left" }]}>
                                {item.patientName || "Patient"} ·{" "}
                                {item.appointmentNumber}
                              </Text>
                              <Text
                                style={{
                                  fontSize: 12,
                                  color: "#64748B",
                                  marginTop: 2,
                                  textAlign: "left",
                                }}
                              >
                                Dr. {item.doctorName || "—"} ·{" "}
                                {item.appointmentDate} at {item.appointmentTime}
                              </Text>
                            </View>
                            <View style={{ alignItems: "flex-end", gap: 4 }}>
                              <Text style={styles.statusBadge}>
                                {item.appointmentStatus}
                              </Text>
                              <Text style={{ fontSize: 11, color: "#64748B", fontWeight: "600" }}>
                                {item.appointmentType}
                              </Text>
                            </View>
                          </View>
                        ))}
                    </View>
                    <PaginationControls
                      currentPage={historyPage}
                      totalPages={Math.ceil(
                        historyAppointments.length / HISTORY_PAGE_SIZE,
                      )}
                      totalElements={historyAppointments.length}
                      onPageChange={setHistoryPage}
                    />
                  </>
                )}
              </View>
            </>
          )}
        </ScrollView>

        <Modal
          visible={showBookingModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowBookingModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeaderRow}>
                <Text style={styles.modalTitle}>Book Walk-in Appointment</Text>
                <TouchableOpacity
                  onPress={() => setShowBookingModal(false)}
                  style={styles.modalCloseIconBtn}
                >
                  <Ionicons name="close" size={20} color="#64748B" />
                </TouchableOpacity>
              </View>
              <Text style={styles.modalSubtitle}>
                Register a walk-in patient consultation slot.
              </Text>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Select Patient *</Text>
                {renderContainedDropdown(
                  "bookingPatient",
                  bookingPatientId,
                  "-- Select Patient --",
                  patients.map((p) => ({
                    label: `${p.accountName} (Code: ${p.patientCode})`,
                    value: p.id,
                  })),
                  setBookingPatientId,
                  "No patients available",
                )}
                {bookingPatientId &&
                  patients.find((p) => p.id === bookingPatientId)
                    ?.accountName === "Unknown Account" && (
                    <View
                      style={{
                        marginTop: 10,
                        padding: 12,
                        backgroundColor: "rgba(220, 38, 38, 0.1)",
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: "rgba(220, 38, 38, 0.3)",
                      }}
                    >
                      <Text
                        style={{
                          color: "#DC2626",
                          fontSize: 13,
                          fontWeight: "600",
                          marginBottom: 8,
                        }}
                      >
                        ⚠️ This patient record is corrupted (Unknown Account).
                      </Text>
                      <TouchableOpacity
                        style={[
                          styles.editProfileBtn,
                          {
                            backgroundColor: "#DC2626",
                            borderColor: "#B91C1C",
                            alignSelf: "flex-start",
                          },
                        ]}
                        onPress={() =>
                          Alert.alert(
                            "Delete Corrupted Record",
                            "Are you sure you want to delete this patient record?",
                            [
                              { text: "Cancel", style: "cancel" },
                              {
                                text: "Delete",
                                style: "destructive",
                                onPress: () => handleDeleteCorruptedPatient(bookingPatientId),
                              },
                            ],
                          )
                        }
                        disabled={bookingLoading}
                      >
                        <Text
                          style={[styles.editProfileText, { color: "#FFFFFF" }]}
                        >
                          Delete Record
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Select Doctor *</Text>
                {renderContainedDropdown(
                  "bookingDoctor",
                  bookingDoctorId,
                  "-- Select Doctor --",
                  doctors.map((d) => ({
                    label: `Dr. ${d.accountName} (${d.specialization})`,
                    value: d.id,
                  })),
                  setBookingDoctorId,
                  "No doctors available",
                )}
              </View>

              <View style={{ marginBottom: 16 }}>
                <CustomDatePicker
                  label="Appointment Date *"
                  value={bookingDate}
                  onChange={setBookingDate}
                  minimumDate={new Date()}
                  placeholder="Select date"
                />
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Appointment Time *</Text>
                <View style={styles.pickerWrapper}>
                  <Picker
                    selectedValue={bookingTime}
                    onValueChange={(val: string) => setBookingTime(val)}
                    dropdownIconColor="#64748B"
                    style={
                      {
                        color: "#0F172A",
                        height: 50,
                        borderWidth: 0,
                        backgroundColor: "transparent",
                        outlineStyle: "none",
                      } as any
                    }
                  >
                    <Picker.Item label="Select time slot..." value="" color="#94A3B8" />
                    {Array.from({ length: (22 - 9) * 4 }, (_, i) => {
                      const hour = 9 + Math.floor(i / 4);
                      const min = (i % 4) * 15;
                      const value = `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
                      const h12 = hour % 12 === 0 ? 12 : hour % 12;
                      const ampm = hour < 12 ? "AM" : "PM";
                      const label = `${h12}:${String(min).padStart(2, "0")} ${ampm}`;
                      return (
                        <Picker.Item
                          key={value}
                          label={label}
                          value={value}
                          color="#0F172A"
                        />
                      );
                    })}
                  </Picker>
                </View>
              </View>

              <CustomInput
                label="Reason for Visit"
                placeholder="e.g. Regular Checkup / Fever"
                value={bookingReason}
                onChangeText={setBookingReason}
                darkTheme={true}
              />

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Appointment Type *</Text>
                <View style={styles.pickerWrapper}>
                  <Picker
                    selectedValue={appointmentType}
                    onValueChange={(val: any) => setAppointmentType(val)}
                    dropdownIconColor="#64748B"
                    style={
                      {
                        color: "#0F172A",
                        height: 50,
                        borderWidth: 0,
                        backgroundColor: "transparent",
                        outlineStyle: "none",
                      } as any
                    }
                  >
                    <Picker.Item
                      label="Walk-In"
                      value="WALK_IN"
                      color="#0F172A"
                    />
                    <Picker.Item
                      label="Online"
                      value="ONLINE"
                      color="#0F172A"
                    />
                  </Picker>
                </View>
              </View>

              <View style={styles.modalButtonRow}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setShowBookingModal(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <PrimaryButton
                  title="Book Appointment"
                  onPress={handleCreateAppointment}
                  loading={bookingLoading}
                  style={styles.modalSubmitBtn}
                />
              </View>
            </View>
          </View>
        </Modal>

        {/* Edit Profile Modal */}
        <Modal
          visible={showEditModal}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowEditModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeaderRow}>
                <Text style={styles.modalTitle}>Edit Profile</Text>
                <TouchableOpacity
                  onPress={() => setShowEditModal(false)}
                  style={styles.modalCloseIconBtn}
                >
                  <Ionicons name="close" size={20} color="#64748B" />
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 500, marginTop: 10 }}>
                <View style={{ marginBottom: 16 }}>
                  <Text style={styles.fieldLabel}>Hospital</Text>
                  <View style={styles.pickerWrapper}>
                    <Picker
                      selectedValue={editHospitalId}
                      onValueChange={(val) => {
                        setEditHospitalId(val);
                        getDepartmentsByHospital(val)
                          .then((d) => {
                            setEditDepartments(d);
                            setEditDepartmentId(d.length > 0 ? d[0].id : "");
                          })
                          .catch(() => {});
                      }}
                      style={
                        {
                          height: 50,
                          borderWidth: 0,
                          outlineStyle: "none",
                        } as any
                      }
                    >
                      <Picker.Item label="-- Select Hospital --" value="" />
                      {hospitals.map((h) => (
                        <Picker.Item
                          key={h.id}
                          label={h.hospitalName}
                          value={h.id}
                        />
                      ))}
                    </Picker>
                  </View>
                </View>

                <View style={{ marginBottom: 16 }}>
                  <Text style={styles.fieldLabel}>Department</Text>
                  <View style={styles.pickerWrapper}>
                    <Picker
                      selectedValue={editDepartmentId}
                      onValueChange={setEditDepartmentId}
                      style={
                        {
                          height: 50,
                          borderWidth: 0,
                          outlineStyle: "none",
                        } as any
                      }
                    >
                      <Picker.Item label="-- Select Department --" value="" />
                      {editDepartments.map((d) => (
                        <Picker.Item
                          key={d.id}
                          label={d.departmentName}
                          value={d.id}
                        />
                      ))}
                    </Picker>
                  </View>
                </View>

                <CustomInput
                  label="Employee Code *"
                  value={editEmployeeCode}
                  onChangeText={setEditEmployeeCode}
                />

                <View style={{ marginBottom: 16 }}>
                  <Text style={styles.fieldLabel}>Shift</Text>
                  <View style={styles.pickerWrapper}>
                    <Picker
                      selectedValue={editShift}
                      onValueChange={setEditShift}
                      style={
                        {
                          height: 50,
                          borderWidth: 0,
                          outlineStyle: "none",
                        } as any
                      }
                    >
                      <Picker.Item label="Morning" value="MORNING" />
                      <Picker.Item label="Evening" value="EVENING" />
                      <Picker.Item label="Night" value="NIGHT" />
                    </Picker>
                  </View>
                </View>

                <Text style={styles.fieldLabel}>Joining Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#94A3B8"
                  value={editJoiningDate}
                  onChangeText={setEditJoiningDate}
                  {...({ type: "date" } as any)}
                />

                <View style={styles.modalButtonRow}>
                  <TouchableOpacity
                    onPress={() => setShowEditModal(false)}
                    style={styles.modalCancelBtn}
                  >
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <PrimaryButton
                    title="Save Changes"
                    onPress={handleEditProfile}
                    loading={savingEdit}
                    style={{ flex: 1, width: "auto", paddingHorizontal: 16 }}
                  />
                </View>
                <DeleteProfileButton onDeleted={() => setShowEditModal(false)} />
              </ScrollView>
            </View>
          </View>
        </Modal>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC", overflow: "hidden" },
  gradientContainer: { flex: 1 },
  scrollContent: {
    padding: 20,
    width: "100%",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
  },
  header: {
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 1)",
    marginBottom: 20,
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  iconBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.5)",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
  },
  headerInfo: { flex: 1, minWidth: 0 },
  headerActions: { gap: 8, alignItems: "flex-end", flexShrink: 0 },
  portalBadge: {
    fontSize: 12,
    fontWeight: "800",
    color: "#C4B5FD",
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  welcomeTitle: { fontSize: 24, fontWeight: "800", color: "#0F172A" },
  userEmail: { fontSize: 13, color: "#475569", marginTop: 2 },
  profileMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  metaText: {
    fontSize: 12,
    backgroundColor: "rgba(139, 92, 246, 0.1)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    color: "#C4B5FD",
    fontWeight: "700",
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.3)",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0, 0, 0, 0.04)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.08)",
  },
  logoutText: { fontSize: 13, fontWeight: "700", color: "#C4B5FD" },
  bookWalkinBtn: {
    backgroundColor: "#8B5CF6",
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 20,
    shadowColor: "#8B5CF6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  bookWalkinBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  sectionCard: {
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.5)",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 14,
    elevation: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 14,
    letterSpacing: -0.3,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 14,
    color: "#0F172A",
    marginBottom: 16,
    height: 50,
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    overflow: "hidden",
    height: 50,
    justifyContent: "center",
    marginBottom: 16,
  },
  queueHeaderRow: { marginTop: 10, marginBottom: 10 },
  queueHeaderTitle: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  emptyCard: {
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  emptyText: { color: "#64748B", fontSize: 13 },
  queueList: { gap: 12 },
  queueCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  tokenBox: { alignItems: "center" },
  tokenNum: { fontSize: 18, fontWeight: "800", color: "#C4B5FD" },
  queueNum: { fontSize: 11, color: "#64748B" },
  tokenMeta: { alignItems: "flex-end", gap: 4 },
  apptNum: { fontSize: 13, fontWeight: "700", color: "#0F172A" },
  statusBadge: {
    fontSize: 11,
    fontWeight: "800",
    color: "#C4B5FD",
    backgroundColor: "rgba(139, 92, 246, 0.1)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.3)",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 24,
    padding: 24,
    width: "100%",
    maxWidth: 460,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 12,
  },
  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalCloseIconBtn: { padding: 4 },
  modalTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  modalSubtitle: { fontSize: 13, color: "#475569", marginBottom: 16 },
  modalButtonRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 12,
    marginTop: 18,
  },
  modalCancelBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  modalCancelText: { color: "#475569", fontSize: 14, fontWeight: "700" },
  modalSubmitBtn: { backgroundColor: "#8B5CF6", paddingHorizontal: 20 },
  formCard: {
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.5)",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
    marginBottom: 20,
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: "800",
    color: "#8B5CF6",
    marginTop: 10,
    marginBottom: 14,
  },
  editProfileBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  editProfileText: { fontSize: 13, fontWeight: "700" },
});
