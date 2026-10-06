import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, SafeAreaView, StatusBar, ActivityIndicator,
  RefreshControl, Modal, Image, Alert, TextInput, Platform,
  useWindowDimensions
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import Toast from "react-native-toast-message";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Picker } from "@react-native-picker/picker";

import {
  getUserSession,
  setSelectedHospitalId,
  clearSelectedHospitalId,
} from "../../src/storage/AuthStorage";
import { getDoctorByAccountId, DoctorResponse, createDoctorProfile, updateDoctorProfile } from "../../src/services/DoctorService";

import {
  getAllHospitals,
  getPublicHospitals,
  HospitalResponse,
} from "../../src/services/HospitalService";
import { getDepartmentsByHospital, getPublicDepartmentsByHospital, DepartmentResponse } from "../../src/services/DepartmentService";
import { getAppointmentsByDoctor, AppointmentResponse } from "../../src/services/AppointmentService";
import CustomInput from "../../src/components/inputs/CustomInput";
import PrimaryButton from "../../src/components/buttons/PrimaryButton";
import { createMedicalRecord } from "../../src/services/MedicalRecordService";
import { saveVisit, getConsultationByAppointmentId, ConsultationResponse } from "../../src/services/ConsultationService";
import { generateInvoice } from "../../src/services/BillingService";
import { createPrescription } from "../../src/services/PrescriptionService";
import {
  getTodayQueueByDoctor,
  callNextPatient,
  startConsultation,
  completeConsultation,
  skipQueuePatient,
  recallQueue,
  QueueResponse,
} from "../../src/services/QueueService";

export interface PrescriptionMedicineItem {
  id: string;
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  timing: string[];
  foodTiming: string;
  instructions: string;
}

const createEmptyMedicine = (): PrescriptionMedicineItem => ({
  id: Date.now().toString() + "_" + Math.random().toString(36).substring(2, 7),
  medicineName: "",
  dosage: "",
  frequency: "",
  duration: "",
  timing: [],
  foodTiming: "",
  instructions: "",
});

export default function DoctorHomeScreen() {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [sessionUser, setSessionUser] = useState<any>(null);
  const [profile, setProfile] = useState<DoctorResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [queue, setQueue] = useState<QueueResponse[]>([]);

  // Clinical Consultation Modal state
  const [showConsultModal, setShowConsultModal] = useState(false);
  const [consultQueueItem, setConsultQueueItem] = useState<QueueResponse | null>(null);
  const [activeConsultationRecord, setActiveConsultationRecord] = useState<ConsultationResponse | null>(null);
  const [diagnosis, setDiagnosis] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [visitRemarks, setVisitRemarks] = useState("");
  const [medicines, setMedicines] = useState<PrescriptionMedicineItem[]>([createEmptyMedicine()]);
  const [submittingClinical, setSubmittingClinical] = useState(false);
  const [appointments, setAppointments] = useState<AppointmentResponse[]>([]);
  const [activeTab, setActiveTab] = useState<"home" | "appointments" | "records" | "profile">("home");

  const [needsProfile, setNeedsProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [hospitals, setHospitals] = useState<HospitalResponse[]>([]);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState("");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [qualification, setQualification] = useState("");
  const [experience, setExperience] = useState("");
  const [consultationFee, setConsultationFee] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");

  // Edit profile
  const [showEditModal, setShowEditModal] = useState(false);
  const [editSpecialization, setEditSpecialization] = useState("");
  const [editQualification, setEditQualification] = useState("");
  const [editExperience, setEditExperience] = useState("");
  const [editFee, setEditFee] = useState("");
  const [editLicense, setEditLicense] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const handleLogout = () => {
    router.push("/logout?role=doctor");
  };

  const loadData = async (showLoadingIndicator = true) => {
    try {
      if (showLoadingIndicator) {
        setLoading(true);
      }

      const session = await getUserSession();
      setSessionUser(session);

      if (!session?.id) {
        throw new Error("Doctor session not found");
      }

      try {
        /*
         * Existing doctor profile.
         *
         * If the profile exists, its hospital becomes the authoritative
         * tenant and is stored for all subsequent API requests.
         */
        const foundProfile = await getDoctorByAccountId(session.id);

        setProfile(foundProfile);
        setNeedsProfile(false);

        if (foundProfile.hospitalId) {
          await setSelectedHospitalId(foundProfile.hospitalId);
        }

        try {
          const doctorQueue = await getTodayQueueByDoctor(foundProfile.id);
          // The dashboard queue is an active-work queue, not today's history.
          // Completed/skipped/cancelled records must not count as patients currently in queue.
          setQueue(doctorQueue.filter((item) =>
            item.queueStatus === "WAITING" ||
            item.queueStatus === "CALLED" ||
            item.queueStatus === "IN_CONSULTATION"
          ));
        } catch {
          setQueue([]);
        }

        try {
          const appts = await getAppointmentsByDoctor(foundProfile.id);
          setAppointments(appts);
        } catch {
          setAppointments([]);
        }

        return;
      } catch (err: any) {

        /*
         * 404 means this account has no DoctorEntity yet.
         * This is the normal profile-completion state.
         *
         * Do NOT treat 403 as "profile missing".
         */
        if (err?.response?.status !== 404) {
          throw err;
        }

        /*
         * New doctor:
         * no hospital tenant exists yet.
         *
         * Clear any stale hospital selection from a previous session.
         */
        await clearSelectedHospitalId();

        setProfile(null);
        setNeedsProfile(true);

        /*
         * /api/hospitals requires an existing tenant and therefore
         * would return 403 here.
         *
         * /api/hospitals/public is specifically intended for onboarding.
         */
        const publicHospitals = await getPublicHospitals();

        const availableHospitals: HospitalResponse[] =
          publicHospitals.map((hospital) => ({
            id: hospital.id,
            hospitalName: hospital.hospitalName,
            hospitalCode: hospital.hospitalCode,
            city: hospital.city,
            state: hospital.state,
            hospitalType: hospital.hospitalType as
              | "GOVERNMENT"
              | "PRIVATE"
              | "TRUST"
              | "CLINIC"
              | undefined,
          }));

        setHospitals(availableHospitals);

        /*
         * Do NOT automatically select a hospital here.
         * The doctor must explicitly choose one.
         */
        setSelectedHospitalId("");
        setSelectedDepartmentId("");
        setDepartments([]);
      }

    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error loading dashboard",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Failed to fetch doctor data",
      });
    } finally {
      if (showLoadingIndicator) {
        setLoading(false);
      }
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData(false);
    setRefreshing(false);
  };

  useEffect(() => {
    const initializeDashboard = async () => {
      await loadData();
    };
  
    void initializeDashboard();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      void loadData(false);
    }, [])
  );

  useEffect(() => {
    let active = true;

    const fetchDepts = async () => {
      if (!selectedHospitalId) {
        setDepartments([]);
        setSelectedDepartmentId("");
        return;
      }

      try {
        const depts = await getPublicDepartmentsByHospital(
          selectedHospitalId
        );

        if (!active) return;

        setDepartments(depts);

        /*
         * Do not silently select the first department.
         * Let the doctor explicitly choose.
         */
        setSelectedDepartmentId("");
      } catch (error) {
        if (!active) return;

        setDepartments([]);
        setSelectedDepartmentId("");

        Toast.show({
          type: "error",
          text1: "Unable to load departments",
          text2: "Please verify the selected hospital.",
        });
      }
    };

    void fetchDepts();

    return () => {
      active = false;
    };
  }, [selectedHospitalId]);



  const handleSaveProfile = async () => {
    if (!selectedHospitalId) { Toast.show({ type: "error", text1: "Validation", text2: "Please select a hospital." }); return; }
    if (!selectedDepartmentId) { Toast.show({ type: "error", text1: "Validation", text2: "Please select a department." }); return; }
    if (!specialization.trim()) { Toast.show({ type: "error", text1: "Validation", text2: "Specialization is required." }); return; }
    if (!qualification.trim()) { Toast.show({ type: "error", text1: "Validation", text2: "Qualification is required." }); return; }
    if (!experience) { Toast.show({ type: "error", text1: "Validation", text2: "Experience is required." }); return; }
    if (!consultationFee) { Toast.show({ type: "error", text1: "Validation", text2: "Consultation fee is required." }); return; }
    if (!licenseNumber.trim()) { Toast.show({ type: "error", text1: "Validation", text2: "License number is required." }); return; }
    try {
      setSavingProfile(true);
      await setSelectedHospitalId(selectedHospitalId);
      const createdProfile = await createDoctorProfile({
        accountId: sessionUser.id,
        hospitalId: selectedHospitalId,
        departmentId: selectedDepartmentId,
        specialization: specialization.trim(),
        qualification: qualification.trim(),
        experience: parseInt(experience, 10),
        consultationFee: parseFloat(consultationFee),
        licenseNumber: licenseNumber.trim(),
      });
      if (createdProfile.hospitalId) {
        await setSelectedHospitalId(createdProfile.hospitalId);
      }
      Toast.show({ type: "success", text1: "Profile Completed!" });
      loadData();
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Error", text2: err?.response?.data?.message || err?.message || "Failed to save." });
    } finally { setSavingProfile(false); }
  };

  const openEditModal = () => {
    router.push("/doctor/edit-profile");
  };

  const handleEditProfile = async () => {
    if (!profile) return;
    if (!editSpecialization.trim()) { Toast.show({ type: "error", text1: "Validation", text2: "Specialization is required." }); return; }
    if (!editLicense.trim()) { Toast.show({ type: "error", text1: "Validation", text2: "License number is required." }); return; }
    try {
      setSavingEdit(true);
      await updateDoctorProfile(profile.id, {
        accountId: sessionUser.id,
        hospitalId: profile.hospitalId,
        departmentId: profile.departmentId,
        specialization: editSpecialization.trim(),
        qualification: editQualification.trim(),
        experience: parseInt(editExperience, 10) || profile.experience,
        consultationFee: parseFloat(editFee) || profile.consultationFee,
        licenseNumber: editLicense.trim(),
      });
      Toast.show({ type: "success", text1: "Profile Updated!" });
      setShowEditModal(false);
      loadData();
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Update Failed", text2: err?.response?.data?.message || err?.message || "Please try again." });
    } finally { setSavingEdit(false); }
  };

  const handleCallNext = async () => {
    if (!profile) return;
    try {
      setLoading(true);
      const res = await callNextPatient(profile.id);
      Toast.show({ type: "success", text1: "Patient Called", text2: `Token ${res.tokenNumber} called.` });
      await loadData(false);
    } catch (err: any) {
      Alert.alert("Queue Empty", "There are no more patients in the queue.");
    } finally { setLoading(false); }
  };

  const handleStartConsultation = async (queueId: string) => {
    try {
      setLoading(true);
      await startConsultation(queueId);
      Toast.show({ type: "success", text1: "Consultation Started" });
      await loadData(false);
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Error", text2: err?.response?.data?.message || err?.message || "Failed." });
    } finally { setLoading(false); }
  };

  const openClinicalModal = async (queueItem: QueueResponse) => {
    try {
      setLoading(true);
      setConsultQueueItem(queueItem);
      setDiagnosis("");
      setClinicalNotes("");
      setVisitRemarks("");
      setMedicines([createEmptyMedicine()]);

      if (queueItem.appointmentId) {
        try {
          const c = await getConsultationByAppointmentId(queueItem.appointmentId);
          setActiveConsultationRecord(c);
        } catch {
          setActiveConsultationRecord(null);
        }
      }
      setShowConsultModal(true);
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Error", text2: "Failed to open consultation details." });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveClinicalWorkflow = async () => {
    if (!consultQueueItem || !profile) return;
    if (!diagnosis.trim()) {
      Toast.show({ type: "error", text1: "Validation", text2: "Diagnosis is required." });
      return;
    }
    if (!visitRemarks.trim()) {
      Toast.show({ type: "error", text1: "Validation", text2: "Visit summary remarks are required." });
      return;
    }

    try {
      setSubmittingClinical(true);

      if (!consultQueueItem.patientId) {
        throw new Error("Patient ID is missing for this queue item.");
      }

      // 1. Create Medical Record
      const createdRecord = await createMedicalRecord({
        patientId: consultQueueItem.patientId,
        doctorId: profile.id,
        appointmentId: consultQueueItem.appointmentId,
        diagnosis: diagnosis.trim(),
        notes: clinicalNotes.trim(),
        recordDate: new Date().toISOString().split("T")[0],
      });

      // 2. Create Prescription if medicine details are provided
      const validMedicines = medicines.filter((m) => m.medicineName.trim().length > 0);
      let prescriptionFailed = false;
      let rxErrorMessage = "";

      if (validMedicines.length > 0 && consultQueueItem.appointmentId) {
        try {
          const rxPayload = validMedicines.map((m) => {
            const extraInfo: string[] = [];
            if (m.timing && m.timing.length > 0) extraInfo.push(`Timing: ${m.timing.join(", ")}`);
            if (m.foodTiming) extraInfo.push(`Food: ${m.foodTiming}`);
            if (m.instructions && m.instructions.trim()) extraInfo.push(m.instructions.trim());

            return {
              medicineName: m.medicineName.trim(),
              dosage: m.dosage.trim() || "As directed",
              frequency: m.frequency.trim() || (m.timing && m.timing.length ? m.timing.join(", ") : "Once daily"),
              duration: m.duration.trim() || "5 days",
              instructions: extraInfo.length > 0 ? extraInfo.join(" | ") : undefined,
            };
          });

          await createPrescription({
            appointmentId: consultQueueItem.appointmentId,
            medicalRecordId: createdRecord.id,
            medicines: rxPayload,
          });
        } catch (rxErr: any) {
          prescriptionFailed = true;
          rxErrorMessage = rxErr?.response?.data?.message || rxErr?.message || "Prescription creation failed.";
          Toast.show({
            type: "warning",
            text1: "Prescription Alert",
            text2: `Medical record saved, but prescription failed: ${rxErrorMessage}`,
          });
        }
      }

      // 3. Fetch or resolve Consultation ID
      let consultId = activeConsultationRecord?.id;
      if (!consultId && consultQueueItem.appointmentId) {
        const freshConsult = await getConsultationByAppointmentId(consultQueueItem.appointmentId);
        consultId = freshConsult.id;
      }

      if (!consultId) {
        throw new Error("Active consultation record not found for this appointment.");
      }

      // 4. Save Visit Summary
      await saveVisit(consultId, visitRemarks.trim());

      // 5. Complete Queue & Consultation
      await completeConsultation(consultQueueItem.id);

      // 6. Generate Billing Invoice for Patient (with non-silent error handling)
      let billingFailed = false;
      let billingErrorMessage = "";
      if (consultQueueItem.appointmentId) {
        try {
          await generateInvoice(consultQueueItem.appointmentId);
        } catch (billingError: any) {
          billingFailed = true;
          billingErrorMessage = billingError?.response?.data?.message || billingError?.message || "Invoice generation failed.";
        }
      }

      if (billingFailed || prescriptionFailed) {
        const warnings = [
          prescriptionFailed ? `Prescription: ${rxErrorMessage}` : null,
          billingFailed ? `Billing: ${billingErrorMessage}` : null,
        ].filter(Boolean).join(" | ");

        Toast.show({
          type: "warning",
          text1: "Consultation Completed",
          text2: `Clinical records saved. Alert: ${warnings}`,
        });
      } else {
        Toast.show({
          type: "success",
          text1: "Consultation Completed",
          text2: validMedicines.length > 0
            ? "Medical record, prescription & billing invoice generated!"
            : "Medical record & billing invoice generated!",
        });
      }

      setShowConsultModal(false);
      await loadData(false);
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Completion Failed", text2: err?.response?.data?.message || err?.message || "Failed to submit clinical workflow." });
    } finally {
      setSubmittingClinical(false);
    }
  };

  const handleSkipPatient = async (queueId: string) => {
    try {
      setLoading(true);
      await skipQueuePatient(queueId);
      Toast.show({ type: "info", text1: "Patient Skipped" });
      await loadData(false);
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Error", text2: err?.response?.data?.message || err?.message || "Failed." });
    } finally { setLoading(false); }
  };

  const handleRecallPatient = async (queueId: string) => {
    try {
      setLoading(true);
      await recallQueue(queueId);
      Toast.show({ type: "success", text1: "Patient Recalled" });
      await loadData(false);
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Error", text2: err?.response?.data?.message || err?.message || "Failed." });
    } finally { setLoading(false); }
  };

  const getWaitingCount = () => queue.filter(q => q.queueStatus === "WAITING").length;
  const getInConsultationCount = () => queue.filter(q => q.queueStatus === "IN_CONSULTATION").length;
  const getCompletedCount = () => queue.filter(q => q.queueStatus === "COMPLETED").length;
  const activeConsultation = queue.find(q => q.queueStatus === "IN_CONSULTATION");
  const calledPatient = queue.find(q => q.queueStatus === "CALLED");

  if (loading && !refreshing) {
    return (<View style={styles.loadingContainer}><ActivityIndicator size="large" color="#0284C7" /></View>);
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      {/* Top Navbar */}
      <View style={styles.navbar}>
        <View style={styles.navLeft}>
          <Ionicons name="pulse" size={26} color="#0284C7" />
          <Text style={styles.navLogoText}>Health<Text style={{color: '#0284C7'}}>Nexus</Text></Text>
        </View>
        <View style={styles.navRight}>
          <TouchableOpacity style={styles.navIconBtn}>
            <Ionicons name="notifications-outline" size={22} color="#475569" />
            <View style={styles.navBadge} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.7}>
            <Ionicons name="log-out-outline" size={18} color="#EF4444" />
            <Text style={styles.logoutBtnText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 100 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0284C7" />}
      >
        {needsProfile ? (
          <View style={styles.profilePageWrapper}>
            {/* Left Column: Form */}
            <View style={styles.profileFormCol}>
              {/* Badge */}
              <View style={styles.profileBadgeRow}>
                <Ionicons name="person-outline" size={14} color="#0284C7" />
                <Text style={styles.profileBadgeText}>DOCTOR PROFILE</Text>
              </View>

              <Text style={styles.profileTitle}>Complete Your Profile</Text>
              <Text style={styles.profileSubtitle}>Fill in your professional details to proceed.</Text>

              {/* Step Indicators */}
              <View style={styles.stepRow}>
                <View style={styles.stepItemActive}>
                  <View style={styles.stepCircleActive}><Text style={styles.stepNumActive}>1</Text></View>
                  <Text style={styles.stepLabelActive}>Profile Details</Text>
                </View>
                <View style={styles.stepLine} />
                <View style={styles.stepItem}>
                  <View style={styles.stepCircle}><Text style={styles.stepNum}>2</Text></View>
                  <Text style={styles.stepLabel}>Hospital & Department</Text>
                </View>
                <View style={styles.stepLine} />
                <View style={styles.stepItem}>
                  <View style={styles.stepCircle}><Text style={styles.stepNum}>3</Text></View>
                  <Text style={styles.stepLabel}>Documents</Text>
                </View>
              </View>

              {/* Hospital Picker */}
              <View style={styles.profileFieldGroup}>
                <View style={styles.profileFieldLabelRow}>
                  <Ionicons name="business-outline" size={16} color="#0284C7" style={{ marginRight: 6 }} />
                  <Text style={styles.profileFieldLabel}>Select Hospital <Text style={{ color: "#EF4444" }}>*</Text></Text>
                </View>
                <View style={styles.profilePickerWrapper}>
                  <Picker
                    mode="dropdown"
                    selectedValue={selectedHospitalId}
                    onValueChange={async (value) => {
                      setSelectedHospitalId(value);
                      setSelectedDepartmentId("");
                      setDepartments([]);

                      if (value) {
                        await setSelectedHospitalId(value);
                      } else {
                        await clearSelectedHospitalId();
                      }
                    }}
                    dropdownIconColor="#64748B"
                    style={{
                      width: "100%",
                      maxWidth: "100%",
                      color: "#0F172A",
                      height: 50,
                      backgroundColor: "transparent",
                      outlineStyle: "none",
                    } as any}
                  >
                    <Picker.Item
                      label="Select Hospital"
                      value=""
                      color="#94A3B8"
                    />

                    {hospitals.map((hospital) => (
                      <Picker.Item
                        key={hospital.id}
                        label={hospital.hospitalName}
                        value={hospital.id}
                        color="#0F172A"
                      />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Department Picker */}
              <View style={styles.profileFieldGroup}>
                <View style={styles.profileFieldLabelRow}>
                  <Ionicons name="git-branch-outline" size={16} color="#0284C7" style={{ marginRight: 6 }} />
                  <Text style={styles.profileFieldLabel}>Select Department <Text style={{ color: "#EF4444" }}>*</Text></Text>
                </View>
                <View style={styles.profilePickerWrapper}>
                  <Picker mode="dropdown" selectedValue={selectedDepartmentId} onValueChange={setSelectedDepartmentId} dropdownIconColor="#64748B" style={{ width: "100%", maxWidth: "100%", color: "#0F172A", height: 50, backgroundColor: "transparent", outlineStyle: "none" } as any}>
                    <Picker.Item label="Select Department" value="" color="#94A3B8" />
                    {departments.map(d => <Picker.Item key={d.id} label={d.departmentName} value={d.id} color="#0F172A" />)}
                  </Picker>
                </View>
              </View>

              {/* Specialization */}
              <View style={styles.profileFieldGroup}>
                <View style={styles.profileFieldLabelRow}>
                  <Ionicons name="school-outline" size={16} color="#0284C7" style={{ marginRight: 6 }} />
                  <Text style={styles.profileFieldLabel}>Specialization <Text style={{ color: "#EF4444" }}>*</Text></Text>
                </View>
                <CustomInput placeholder="e.g. Cardiologist" value={specialization} onChangeText={setSpecialization} darkTheme={false} style={styles.profileInput as any} />
              </View>

              {/* Qualification */}
              <View style={styles.profileFieldGroup}>
                <View style={styles.profileFieldLabelRow}>
                  <Ionicons name="document-text-outline" size={16} color="#0284C7" style={{ marginRight: 6 }} />
                  <Text style={styles.profileFieldLabel}>Qualification <Text style={{ color: "#EF4444" }}>*</Text></Text>
                </View>
                <CustomInput placeholder="e.g. MD, MBBS" value={qualification} onChangeText={setQualification} darkTheme={false} style={styles.profileInput as any} />
              </View>

              {/* Experience */}
              <View style={styles.profileFieldGroup}>
                <View style={styles.profileFieldLabelRow}>
                  <Ionicons name="briefcase-outline" size={16} color="#0284C7" style={{ marginRight: 6 }} />
                  <Text style={styles.profileFieldLabel}>Experience (Years) <Text style={{ color: "#EF4444" }}>*</Text></Text>
                </View>
                <CustomInput placeholder="e.g. 5" value={experience} onChangeText={setExperience} keyboardType="numeric" maxLength={2} darkTheme={false} style={styles.profileInput as any} />
              </View>

              {/* Consultation Fee */}
              <View style={styles.profileFieldGroup}>
                <View style={styles.profileFieldLabelRow}>
                  <Ionicons name="logo-usd" size={16} color="#0284C7" style={{ marginRight: 6 }} />
                  <Text style={styles.profileFieldLabel}>Consultation Fee <Text style={{ color: "#EF4444" }}>*</Text></Text>
                </View>
                <CustomInput placeholder="e.g. 500" value={consultationFee} onChangeText={setConsultationFee} keyboardType="numeric" darkTheme={false} style={styles.profileInput as any} />
              </View>

              {/* License Number */}
              <View style={styles.profileFieldGroup}>
                <View style={styles.profileFieldLabelRow}>
                  <Ionicons name="id-card-outline" size={16} color="#0284C7" style={{ marginRight: 6 }} />
                  <Text style={styles.profileFieldLabel}>License Number <Text style={{ color: "#EF4444" }}>*</Text></Text>
                </View>
                <CustomInput placeholder="Enter Medical License" value={licenseNumber} onChangeText={setLicenseNumber} maxLength={15} darkTheme={false} style={styles.profileInput as any} />
              </View>

              {/* Save Button */}
              <TouchableOpacity style={styles.profileSaveBtn} onPress={handleSaveProfile} activeOpacity={0.85} disabled={savingProfile}>
                <Ionicons name="save-outline" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.profileSaveBtnText}>{savingProfile ? "Saving..." : "Save Profile"}</Text>
                {!savingProfile && <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />}
              </TouchableOpacity>
            </View>

            {/* Right Column: Illustration + Features */}
            <View style={styles.profileRightCol}>
              <View style={styles.profileIllustrationBox}>
                <Image
                  source={require("../../src/assets/images/doctor_illustration.jpg")}
                  style={styles.profileIllustrationImg}
                  resizeMode="contain"
                />
                <Text style={styles.profileQuote}>{`"Complete your profile\nto provide better care\nand reach more patients."`}</Text>
              </View>

              {/* Feature Cards */}
              <View style={styles.profileFeatureCard}>
                <View style={[styles.profileFeatureIcon, { backgroundColor: "#DBEAFE" }]}>
                  <Ionicons name="shield-checkmark-outline" size={18} color="#1D4ED8" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileFeatureTitle}>Build Trust</Text>
                  <Text style={styles.profileFeatureDesc}>Complete profile helps patients know you better.</Text>
                </View>
              </View>

              <View style={styles.profileFeatureCard}>
                <View style={[styles.profileFeatureIcon, { backgroundColor: "#E0F2FE" }]}>
                  <Ionicons name="people-outline" size={18} color="#0284C7" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileFeatureTitle}>Get More Patients</Text>
                  <Text style={styles.profileFeatureDesc}>Increase your visibility in the healthcare network.</Text>
                </View>
              </View>

              <View style={styles.profileFeatureCard}>
                <View style={[styles.profileFeatureIcon, { backgroundColor: "#EDE9FE" }]}>
                  <Ionicons name="calendar-outline" size={18} color="#7C3AED" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileFeatureTitle}>Manage Appointments</Text>
                  <Text style={styles.profileFeatureDesc}>Let patients book consultations easily.</Text>
                </View>
              </View>

              <View style={styles.profileFeatureCard}>
                <View style={[styles.profileFeatureIcon, { backgroundColor: "#DCFCE7" }]}>
                  <Ionicons name="trending-up-outline" size={18} color="#16A34A" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileFeatureTitle}>Grow Your Practice</Text>
                  <Text style={styles.profileFeatureDesc}>Be part of a trusted multi-hospital platform.</Text>
                </View>
              </View>

              <Text style={styles.profileTagline}>Together for{"\n"}a healthier tomorrow 💙</Text>
            </View>
          </View>
        ) : (
          <>
            {activeTab === "home" && (
              <>
                {/* Hero Card matching clean design */}
                <View style={styles.heroBannerCard}>
                  <LinearGradient
                    colors={["#E0F2FE", "#BAE6FD", "#E0E7FF"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.heroBannerGradient}
                  >
                    <View style={styles.heroMainRow}>
                      <View style={styles.heroLeftInfo}>
                        <Text style={styles.greetingSubText}>Good Morning,</Text>
                        <Text style={styles.greetingNameText}>
                          {profile ? `Dr. ${profile.accountName || profile.firstName}` : sessionUser?.name || "Raina Sisodia"}
                        </Text>
                        <Text style={styles.heroDescText}>
                          Your health matters. We're here to support you every step of the way.
                        </Text>
                        <View style={styles.heroBadgePill}>
                          <Ionicons name="sparkles" size={14} color="#0284C7" />
                          <Text style={styles.heroBadgePillText}>Stay healthy, stay happy!</Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        style={styles.heroAvatarWrapper}
                        onPress={() => router.push("/doctor/edit-profile")}
                        activeOpacity={0.8}
                      >
                        {profile?.profileImage || sessionUser?.profileImage ? (
                          <Image
                            source={{ uri: profile?.profileImage || sessionUser?.profileImage }}
                            style={styles.heroIllustrationImg}
                            resizeMode="cover"
                          />
                        ) : (
                          <Image
                            source={require("../../src/assets/images/doctor_illustration.jpg")}
                            style={styles.heroIllustrationImg}
                            resizeMode="cover"
                          />
                        )}
                      </TouchableOpacity>
                    </View>
                  </LinearGradient>
                </View>

                {/* 4 Stat Cards Grid matching exact layout */}
                <View style={styles.statsGrid}>
                  <TouchableOpacity style={styles.statCardBlue} onPress={() => setActiveTab("appointments")} activeOpacity={0.85}>
                    <View style={styles.statTopRow}>
                      <View style={[styles.statIconBox, { backgroundColor: "#E0F2FE" }]}>
                        <Ionicons name="calendar-outline" size={20} color="#0284C7" />
                      </View>
                      <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                    </View>
                    <Text style={styles.statLabel}>Upcoming Appointments</Text>
                    <Text style={styles.statCount}>{getWaitingCount()}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.statCardGreen} onPress={() => setActiveTab("appointments")} activeOpacity={0.85}>
                    <View style={styles.statTopRow}>
                      <View style={[styles.statIconBox, { backgroundColor: "#DCFCE7" }]}>
                        <Ionicons name="checkmark-circle-outline" size={20} color="#16A34A" />
                      </View>
                      <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                    </View>
                    <Text style={styles.statLabel}>Completed Visits</Text>
                    <Text style={styles.statCount}>{getCompletedCount()}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.statCardPurple} onPress={() => setActiveTab("records")} activeOpacity={0.85}>
                    <View style={styles.statTopRow}>
                      <View style={[styles.statIconBox, { backgroundColor: "#F3E8FF" }]}>
                        <Ionicons name="document-text-outline" size={20} color="#9333EA" />
                      </View>
                      <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                    </View>
                    <Text style={styles.statLabel}>Prescriptions</Text>
                    <Text style={styles.statCount}>{getCompletedCount()}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.statCardPink} onPress={() => setActiveTab("records")} activeOpacity={0.85}>
                    <View style={styles.statTopRow}>
                      <View style={[styles.statIconBox, { backgroundColor: "#FCE7F3" }]}>
                        <Ionicons name="heart-outline" size={20} color="#EC4899" />
                      </View>
                      <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                    </View>
                    <Text style={styles.statLabel}>Health Records</Text>
                    <Text style={styles.statCount}>{appointments.length}</Text>
                  </TouchableOpacity>
                </View>

                {/* Today's Queue Card */}
                <TouchableOpacity style={styles.queueBannerCard} onPress={() => setActiveTab("appointments")} activeOpacity={0.85}>
                  <View style={styles.queueBannerLeft}>
                    <View style={styles.queueIconBox}>
                      <Ionicons name="calendar" size={22} color="#0284C7" />
                    </View>
                    <View>
                      <Text style={styles.queueBannerTitle}>Today's Queue</Text>
                      <Text style={styles.queueBannerSub}>
                        {queue.length === 0 ? "No patients in queue right now" : `${queue.length} active patient${queue.length === 1 ? "" : "s"} in queue right now`}
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#0284C7" />
                </TouchableOpacity>
              </>
            )}

            {activeTab === "appointments" && (
              <View style={styles.contentSection}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionHeaderLeft}>
                    <View style={styles.sectionHeaderIcon}>
                      <Ionicons name="calendar" size={20} color="#0284C7" />
                    </View>
                    <View>
                      <Text style={styles.sectionTitleText}>Appointments & Queue</Text>
                      <Text style={styles.sectionSubtitle}>Patients waiting for consultation</Text>
                    </View>
                  </View>
                  <View style={styles.sectionHeaderRight}>
                    <TouchableOpacity style={styles.refreshBtn} onPress={onRefresh} activeOpacity={0.7}>
                      <Ionicons name="refresh" size={14} color="#0284C7" style={{marginRight: 4}} />
                      <Text style={styles.refreshBtnText}>Refresh</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Active Consultation Section */}
                <View style={{ marginBottom: 20 }}>
                  {activeConsultation ? (
                    <View style={styles.activeConsultationBox}>
                      <View style={styles.patientIndicatorRow}>
                        <View style={styles.pulseDot} />
                        <Text style={styles.activePatientTitle}>CONSULTATION IN PROGRESS</Text>
                      </View>
                      <Text style={styles.activeToken}>{activeConsultation.tokenNumber}</Text>
                      <Text style={styles.activePatientName}>
                        👤 {activeConsultation.patientName || "Patient"}
                      </Text>
                      <Text style={styles.activePatientLabel}>Appointment Ref: {activeConsultation.appointmentNumber}</Text>
                      <TouchableOpacity style={[styles.primaryActionBtn, styles.completeBtn]} onPress={() => openClinicalModal(activeConsultation)} activeOpacity={0.85}>
                        <Text style={styles.primaryActionBtnText}>📝 Clinical Notes & Complete</Text>
                      </TouchableOpacity>
                    </View>
                  ) : calledPatient ? (
                    <View style={styles.activeCalledBox}>
                      <Text style={styles.activePatientTitle}>PATIENT CALLED TO DESK</Text>
                      <Text style={[styles.activeToken, { color: "#0284C7" }]}>{calledPatient.tokenNumber}</Text>
                      <Text style={styles.activePatientName}>
                        👤 {calledPatient.patientName || "Patient"}
                      </Text>
                      <Text style={styles.activePatientLabel}>Appointment Ref: {calledPatient.appointmentNumber}</Text>
                      <View style={styles.calledActionRow}>
                        <TouchableOpacity style={[styles.halfActionBtn, styles.startBtn]} onPress={() => handleStartConsultation(calledPatient.id)} activeOpacity={0.85}>
                          <Text style={styles.primaryActionBtnText}>🩺 Start</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.halfActionBtn, styles.skipBtn]} onPress={() => handleSkipPatient(calledPatient.id)} activeOpacity={0.8}>
                          <Text style={styles.skipBtnText}>⏭️ Skip</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}
                </View>

                {queue.length === 0 ? (
                  <View style={styles.emptyStateContainer}>
                    <View style={styles.emptyStateIconWrapper}>
                      <Ionicons name="calendar-outline" size={48} color="#38BDF8" />
                    </View>
                    <Text style={styles.emptyStateTitle}>No upcoming appointments</Text>
                    <Text style={styles.emptyStateDesc}>Your upcoming appointments will appear here. Book your next visit for better health.</Text>
                    {!activeConsultation && !calledPatient && (
                      <TouchableOpacity style={styles.callNextBtnEmpty} onPress={handleCallNext} activeOpacity={0.85}>
                        <Text style={styles.callNextBtnText}>Call Next Patient</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ) : (
                  <View style={styles.queueList}>
                    {!activeConsultation && !calledPatient && queue.filter(q => q.queueStatus === "WAITING").length > 0 && (
                        <TouchableOpacity style={styles.callNextBtn} onPress={handleCallNext} activeOpacity={0.85}>
                            <Text style={styles.callNextBtnText}>Call Next Patient</Text>
                        </TouchableOpacity>
                    )}
                    {queue.map((item) => {
                      const statusKey = (item.queueStatus || "").toLowerCase();
                      return (
                        <View key={item.id} style={styles.queueItemCard}>
                          <View style={styles.queueItemLeft}>
                            <View style={styles.tokenBadge}>
                              <Text style={styles.tokenText}>{item.tokenNumber}</Text>
                            </View>
                            <View>
                              <Text style={styles.appointmentNum}>
                                👤 {item.patientName || "Patient"}
                              </Text>
                              <Text style={styles.checkedInTime}>
                                Ref: {item.appointmentNumber}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.queueItemRight}>
                            <Text style={[styles.statusBadge, (styles as any)[statusKey] || styles.waitingBadge]}>{item.queueStatus}</Text>
                            {(item.queueStatus === "WAITING" || item.queueStatus === "CALLED") && (
                              <TouchableOpacity style={styles.inlineSkipBtn} onPress={() => handleSkipPatient(item.id)} activeOpacity={0.8}>
                                <Text style={styles.inlineSkipText}>Skip</Text>
                              </TouchableOpacity>
                            )}
                            {(item.queueStatus === "SKIPPED" || item.queueStatus === "NO_SHOW" || item.queueStatus === "CANCELLED") && (
                              <TouchableOpacity style={[styles.inlineSkipBtn, { backgroundColor: "#E0F2FE", borderColor: "#38BDF8" }]} onPress={() => handleRecallPatient(item.id)} activeOpacity={0.8}>
                                <Text style={[styles.inlineSkipText, { color: "#0284C7" }]}>Recall</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            )}

            {activeTab === "records" && (
              <View style={styles.contentSection}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionHeaderLeft}>
                    <View style={styles.sectionHeaderIcon}>
                      <Ionicons name="document-text" size={20} color="#0284C7" />
                    </View>
                    <View>
                      <Text style={styles.sectionTitleText}>Medical Records</Text>
                      <Text style={styles.sectionSubtitle}>Consultation reports & lab summaries</Text>
                    </View>
                  </View>
                </View>

                {appointments.length === 0 ? (
                  <View style={styles.emptyStateContainer}>
                    <Ionicons name="document-text-outline" size={48} color="#0284C7" style={{ marginBottom: 12 }} />
                    <Text style={styles.emptyStateTitle}>No records found</Text>
                    <Text style={styles.emptyStateDesc}>Completed patient consultation records will appear here.</Text>
                  </View>
                ) : (
                  <View style={{ gap: 12 }}>
                    {appointments.map((appt) => (
                      <View key={appt.id} style={styles.apptCard}>
                        <View style={styles.apptCardHeader}>
                          <Text style={styles.apptNumber}>{appt.appointmentNumber}</Text>
                          <Text style={[styles.apptStatusBadge, appt.appointmentStatus === "COMPLETED" ? styles.apptCompleted : styles.apptScheduled]}>
                            {appt.appointmentStatus}
                          </Text>
                        </View>
                        <Text style={styles.apptPatient}>👤 {appt.patientName || "Patient"}</Text>
                        <Text style={styles.apptDate}>📅 {appt.appointmentDate} at {appt.appointmentTime}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {activeTab === "profile" && (
              <View style={styles.contentSection}>
                <View style={styles.profileSummaryHeader}>
                  <View style={styles.profileAvatarCircle}>
                    {profile?.profileImage || sessionUser?.profileImage ? (
                      <Image source={{ uri: profile?.profileImage || sessionUser?.profileImage }} style={{ width: 70, height: 70, borderRadius: 35 }} />
                    ) : (
                      <Ionicons name="person" size={38} color="#0284C7" />
                    )}
                  </View>
                  <Text style={styles.profileNameText}>
                    {profile ? `Dr. ${profile.accountName || profile.firstName}` : sessionUser?.name || "Raina Sisodia"}
                  </Text>
                  <Text style={styles.profileIdText}>Doctor ID: {profile?.licenseNumber || "HN-DOC-1024"}</Text>

                  <TouchableOpacity style={styles.editProfilePillBtn} onPress={openEditModal} activeOpacity={0.85}>
                    <Ionicons name="create-outline" size={14} color="#0284C7" />
                    <Text style={styles.editProfilePillText}>Edit Profile</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.personalInfoSection}>
                  <Text style={styles.personalInfoTitle}>Personal Information</Text>

                  <View style={styles.infoRowItem}>
                    <View style={styles.infoRowLeft}>
                      <Ionicons name="person-outline" size={16} color="#0284C7" />
                      <Text style={styles.infoRowLabel}>Full Name</Text>
                    </View>
                    <Text style={styles.infoRowVal}>{profile?.accountName || sessionUser?.name || "Dr. Raina Sisodia"}</Text>
                  </View>

                  <View style={styles.infoRowItem}>
                    <View style={styles.infoRowLeft}>
                      <Ionicons name="medkit-outline" size={16} color="#0284C7" />
                      <Text style={styles.infoRowLabel}>Specialization</Text>
                    </View>
                    <Text style={styles.infoRowVal}>{profile?.specialization || "General Physician"}</Text>
                  </View>

                  <View style={styles.infoRowItem}>
                    <View style={styles.infoRowLeft}>
                      <Ionicons name="school-outline" size={16} color="#0284C7" />
                      <Text style={styles.infoRowLabel}>Qualification</Text>
                    </View>
                    <Text style={styles.infoRowVal}>{profile?.qualification || "MBBS, MD"}</Text>
                  </View>

                  <View style={styles.infoRowItem}>
                    <View style={styles.infoRowLeft}>
                      <Ionicons name="cash-outline" size={16} color="#0284C7" />
                      <Text style={styles.infoRowLabel}>Consultation Fee</Text>
                    </View>
                    <Text style={styles.infoRowVal}>₹{profile?.consultationFee || 500}</Text>
                  </View>

                  <View style={styles.infoRowItem}>
                    <View style={styles.infoRowLeft}>
                      <Ionicons name="mail-outline" size={16} color="#0284C7" />
                      <Text style={styles.infoRowLabel}>Email Address</Text>
                    </View>
                    <Text style={styles.infoRowVal}>{sessionUser?.email || "doctor@healthnexus.com"}</Text>
                  </View>
                </View>
              </View>
            )}

            {/* Footer */}
            <View style={styles.footerContainer}>
                <Ionicons name="heart-half-outline" size={20} color="#0284C7" style={{marginRight: 10}} />
                <Text style={styles.footerText}>Better Care  •  Healthier Tomorrow</Text>
            </View>
          </>
        )}
      </ScrollView>

      {/* Bottom Navigation Bar */}
      {!needsProfile && (
        <View style={styles.bottomTabBar}>
          <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab("home")} activeOpacity={0.8}>
            <Ionicons name="home" size={22} color={activeTab === "home" ? "#0284C7" : "#94A3B8"} />
            <Text style={[styles.tabLabel, activeTab === "home" && styles.tabLabelActive]}>Home</Text>
            {activeTab === "home" && <View style={styles.tabActiveIndicator} />}
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab("appointments")} activeOpacity={0.8}>
            <Ionicons name="calendar-outline" size={22} color={activeTab === "appointments" ? "#0284C7" : "#94A3B8"} />
            <Text style={[styles.tabLabel, activeTab === "appointments" && styles.tabLabelActive]}>Appointments</Text>
            {activeTab === "appointments" && <View style={styles.tabActiveIndicator} />}
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab("records")} activeOpacity={0.8}>
            <Ionicons name="document-text-outline" size={22} color={activeTab === "records" ? "#0284C7" : "#94A3B8"} />
            <Text style={[styles.tabLabel, activeTab === "records" && styles.tabLabelActive]}>Records</Text>
            {activeTab === "records" && <View style={styles.tabActiveIndicator} />}
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab("profile")} activeOpacity={0.8}>
            <Ionicons name="person-outline" size={22} color={activeTab === "profile" ? "#0284C7" : "#94A3B8"} />
            <Text style={[styles.tabLabel, activeTab === "profile" && styles.tabLabelActive]}>Profile</Text>
            {activeTab === "profile" && <View style={styles.tabActiveIndicator} />}
          </TouchableOpacity>
        </View>
      )}

      {/* Edit Profile Modal */}
      <Modal visible={showEditModal} transparent animationType="fade" onRequestClose={() => setShowEditModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setShowEditModal(false)} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ marginBottom: 14, padding: 12, backgroundColor: "#0F172A", borderRadius: 8, borderWidth: 1, borderColor: "#334155" }}>
                <Text style={{ color: "#94A3B8", fontSize: 12, marginBottom: 2 }}>Hospital & Department (Established)</Text>
                <Text style={{ color: "#F8FAFC", fontSize: 14, fontWeight: "600" }}>
                  {profile?.hospitalName || "Current Hospital"} • {profile?.departmentName || "Current Department"}
                </Text>
              </View>
              <CustomInput label="Specialization *" placeholder="e.g. Cardiologist" value={editSpecialization} onChangeText={setEditSpecialization} darkTheme={true} />
              <CustomInput label="Qualification" placeholder="e.g. MD, MBBS" value={editQualification} onChangeText={setEditQualification} darkTheme={true} />
              <CustomInput label="Experience (Years)" placeholder="e.g. 5" value={editExperience} onChangeText={setEditExperience} keyboardType="numeric" maxLength={2} darkTheme={true} />
              <CustomInput label="Consultation Fee" placeholder="e.g. 500" value={editFee} onChangeText={setEditFee} keyboardType="numeric" darkTheme={true} />
              <CustomInput label="License Number *" placeholder="Enter Medical License" value={editLicense} onChangeText={setEditLicense} maxLength={15} darkTheme={true} />
              <View style={styles.modalBtnRow}>
                <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setShowEditModal(false)} activeOpacity={0.8}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <PrimaryButton title="Save Changes" onPress={handleEditProfile} loading={savingEdit} style={{ flex: 1, backgroundColor: "#0284C7" }} />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Clinical Consultation Modal */}
      <Modal visible={showConsultModal} transparent animationType="slide" onRequestClose={() => setShowConsultModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { maxHeight: "90%" }]}>
            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalTitle}>Clinical Visit & Summary</Text>
                <Text style={{ fontSize: 13, color: "#64748B", marginTop: 2 }}>
                  Patient: {consultQueueItem?.patientName || "Patient"} • Token #{consultQueueItem?.tokenNumber}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowConsultModal(false)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 12 }}>
              <CustomInput
                label="Diagnosis *"
                placeholder="e.g. Acute Bronchitis, Hypertension"
                value={diagnosis}
                onChangeText={setDiagnosis}
                darkTheme={true}
              />
              <CustomInput
                label="Clinical Notes / Observations"
                placeholder="e.g. Patient reports cough for 3 days. BP 120/80."
                value={clinicalNotes}
                onChangeText={setClinicalNotes}
                multiline={true}
                numberOfLines={3}
                darkTheme={true}
              />
              <CustomInput
                label="Visit Summary & Treatment Plan *"
                placeholder="e.g. Prescribed antibiotics, advised rest and hydration."
                value={visitRemarks}
                onChangeText={setVisitRemarks}
                multiline={true}
                numberOfLines={3}
                darkTheme={true}
              />
              
              {/* Optional Prescription Section */}
              <View style={{ marginTop: 14, marginBottom: 12, padding: 14, backgroundColor: "#0F172A", borderRadius: 12, borderWidth: 1, borderColor: "#334155" }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <Text style={{ color: "#38BDF8", fontSize: 14, fontWeight: "700" }}>
                    💊 Prescription Details (Optional)
                  </Text>
                  <Text style={{ color: "#94A3B8", fontSize: 11 }}>
                    {medicines.filter((m) => m.medicineName.trim()).length} prescribed
                  </Text>
                </View>

                {medicines.map((med, idx) => {
                  return (
                    <View
                      key={med.id}
                      style={{
                        backgroundColor: "#1E293B",
                        borderRadius: 10,
                        padding: 12,
                        marginBottom: 12,
                        borderWidth: 1,
                        borderColor: "#334155",
                      }}
                    >
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <View style={{ backgroundColor: "#0284C7", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 }}>
                            <Text style={{ color: "#FFFFFF", fontSize: 11, fontWeight: "700" }}>
                              MEDICINE {idx + 1}
                            </Text>
                          </View>
                        </View>
                        {medicines.length > 1 && (
                          <TouchableOpacity
                            onPress={() => {
                              setMedicines((prev) => prev.filter((m) => m.id !== med.id));
                            }}
                            style={{ flexDirection: "row", alignItems: "center", backgroundColor: "rgba(244, 63, 94, 0.15)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: "rgba(244, 63, 94, 0.3)" }}
                          >
                            <Ionicons name="trash-outline" size={13} color="#F43F5E" style={{ marginRight: 4 }} />
                            <Text style={{ color: "#F43F5E", fontSize: 11, fontWeight: "600" }}>Remove</Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      {/* Medicine Name */}
                      <View style={{ marginBottom: 12 }}>
                        <Text style={{ fontSize: 13, fontWeight: "600", color: "#F8FAFC", marginBottom: 6 }}>
                          Medicine Name *
                        </Text>
                        <TextInput
                          style={{
                            backgroundColor: "#FFFFFF",
                            borderWidth: 1,
                            borderColor: "#CBD5E1",
                            borderRadius: 10,
                            paddingHorizontal: 14,
                            paddingVertical: Platform.OS === "android" ? 8 : 11,
                            fontSize: 14,
                            color: "#0F172A",
                          }}
                          placeholder="e.g. Paracetamol, Amoxicillin 500mg"
                          placeholderTextColor="#64748B"
                          value={med.medicineName}
                          onChangeText={(val) => {
                            setMedicines((prev) => prev.map((m) => (m.id === med.id ? { ...m, medicineName: val } : m)));
                          }}
                        />
                      </View>

                      {/* Dosage & Frequency */}
                      <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: "600", color: "#F8FAFC", marginBottom: 6 }}>
                            Dosage
                          </Text>
                          <TextInput
                            style={{
                              backgroundColor: "#FFFFFF",
                              borderWidth: 1,
                              borderColor: "#CBD5E1",
                              borderRadius: 10,
                              paddingHorizontal: 12,
                              paddingVertical: Platform.OS === "android" ? 8 : 11,
                              fontSize: 14,
                              color: "#0F172A",
                            }}
                            placeholder="e.g. 500 mg, 1 tab"
                            placeholderTextColor="#64748B"
                            value={med.dosage}
                            onChangeText={(val) => {
                              setMedicines((prev) => prev.map((m) => (m.id === med.id ? { ...m, dosage: val } : m)));
                            }}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: "600", color: "#F8FAFC", marginBottom: 6 }}>
                            Frequency
                          </Text>
                          <TextInput
                            style={{
                              backgroundColor: "#FFFFFF",
                              borderWidth: 1,
                              borderColor: "#CBD5E1",
                              borderRadius: 10,
                              paddingHorizontal: 12,
                              paddingVertical: Platform.OS === "android" ? 8 : 11,
                              fontSize: 14,
                              color: "#0F172A",
                            }}
                            placeholder="e.g. Twice daily"
                            placeholderTextColor="#64748B"
                            value={med.frequency}
                            onChangeText={(val) => {
                              setMedicines((prev) => prev.map((m) => (m.id === med.id ? { ...m, frequency: val } : m)));
                            }}
                          />
                        </View>
                      </View>

                      {/* Duration */}
                      <View style={{ marginBottom: 12 }}>
                        <Text style={{ fontSize: 13, fontWeight: "600", color: "#F8FAFC", marginBottom: 6 }}>
                          Duration
                        </Text>
                        <TextInput
                          style={{
                            backgroundColor: "#FFFFFF",
                            borderWidth: 1,
                            borderColor: "#CBD5E1",
                            borderRadius: 10,
                            paddingHorizontal: 14,
                            paddingVertical: Platform.OS === "android" ? 8 : 11,
                            fontSize: 14,
                            color: "#0F172A",
                          }}
                          placeholder="e.g. 5 days, 1 week"
                          placeholderTextColor="#64748B"
                          value={med.duration}
                          onChangeText={(val) => {
                            setMedicines((prev) => prev.map((m) => (m.id === med.id ? { ...m, duration: val } : m)));
                          }}
                        />
                      </View>

                      {/* When to Take (Timing) */}
                      <View style={{ marginBottom: 12 }}>
                        <Text style={{ fontSize: 13, fontWeight: "600", color: "#F8FAFC", marginBottom: 6 }}>
                          When to Take (Timing)
                        </Text>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                          {["Morning", "Afternoon", "Evening", "Night"].map((t) => {
                            const isSelected = med.timing?.includes(t);
                            return (
                              <TouchableOpacity
                                key={t}
                                onPress={() => {
                                  setMedicines((prev) =>
                                    prev.map((m) => {
                                      if (m.id !== med.id) return m;
                                      const currentTiming = m.timing || [];
                                      const exists = currentTiming.includes(t);
                                      const nextTiming = exists
                                        ? currentTiming.filter((x) => x !== t)
                                        : [...currentTiming, t];
                                      return { ...m, timing: nextTiming };
                                    })
                                  );
                                }}
                                style={{
                                  paddingHorizontal: 10,
                                  paddingVertical: 6,
                                  borderRadius: 8,
                                  borderWidth: 1,
                                  borderColor: isSelected ? "#0284C7" : "#475569",
                                  backgroundColor: isSelected ? "#0284C7" : "#0F172A",
                                  flexDirection: "row",
                                  alignItems: "center",
                                }}
                              >
                                {isSelected && (
                                  <Ionicons name="checkmark-sharp" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
                                )}
                                <Text style={{ fontSize: 12, fontWeight: "600", color: isSelected ? "#FFFFFF" : "#CBD5E1" }}>
                                  {t}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>

                      {/* Food Timing */}
                      <View style={{ marginBottom: 12 }}>
                        <Text style={{ fontSize: 13, fontWeight: "600", color: "#F8FAFC", marginBottom: 6 }}>
                          Food Timing
                        </Text>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                          {["Before Meal", "After Meal", "With Meal", "Empty Stomach", "At Bedtime"].map((ft) => {
                            const isSelected = med.foodTiming === ft;
                            return (
                              <TouchableOpacity
                                key={ft}
                                onPress={() => {
                                  setMedicines((prev) =>
                                    prev.map((m) => (m.id === med.id ? { ...m, foodTiming: isSelected ? "" : ft } : m))
                                  );
                                }}
                                style={{
                                  paddingHorizontal: 10,
                                  paddingVertical: 6,
                                  borderRadius: 8,
                                  borderWidth: 1,
                                  borderColor: isSelected ? "#0D9488" : "#475569",
                                  backgroundColor: isSelected ? "#0D9488" : "#0F172A",
                                }}
                              >
                                <Text style={{ fontSize: 12, fontWeight: "600", color: isSelected ? "#FFFFFF" : "#CBD5E1" }}>
                                  {ft}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>

                      {/* Instructions */}
                      <View>
                        <Text style={{ fontSize: 13, fontWeight: "600", color: "#F8FAFC", marginBottom: 6 }}>
                          Instructions
                        </Text>
                        <TextInput
                          style={{
                            backgroundColor: "#FFFFFF",
                            borderWidth: 1,
                            borderColor: "#CBD5E1",
                            borderRadius: 10,
                            paddingHorizontal: 14,
                            paddingVertical: Platform.OS === "android" ? 8 : 11,
                            fontSize: 14,
                            color: "#0F172A",
                            minHeight: 44,
                          }}
                          placeholder="e.g. Take after food with warm water"
                          placeholderTextColor="#64748B"
                          multiline
                          value={med.instructions}
                          onChangeText={(val) => {
                            setMedicines((prev) => prev.map((m) => (m.id === med.id ? { ...m, instructions: val } : m)));
                          }}
                        />
                      </View>
                    </View>
                  );
                })}

                <TouchableOpacity
                  onPress={() => {
                    setMedicines((prev) => [...prev, createEmptyMedicine()]);
                  }}
                  activeOpacity={0.8}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "rgba(2, 132, 199, 0.15)",
                    borderWidth: 1,
                    borderColor: "#0284C7",
                    borderStyle: "dashed",
                    borderRadius: 10,
                    paddingVertical: 10,
                    marginTop: 4,
                  }}
                >
                  <Ionicons name="add-circle-outline" size={18} color="#38BDF8" style={{ marginRight: 6 }} />
                  <Text style={{ color: "#38BDF8", fontSize: 13, fontWeight: "700" }}>
                    + Add Another Medicine
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={[styles.modalBtnRow, { marginTop: 16 }]}>
                <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setShowConsultModal(false)} activeOpacity={0.8}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <PrimaryButton
                  title="Submit & Complete"
                  onPress={handleSaveClinicalWorkflow}
                  loading={submittingClinical}
                  style={{ flex: 1, backgroundColor: "#0284C7" }}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Toast />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F7FB" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F4F7FB" },
  
  navbar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "rgba(0,0,0,0.05)" },
  navLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  navLogoText: { fontSize: 20, fontWeight: "800", color: "#0F172A" },
  navRight: { flexDirection: "row", alignItems: "center", gap: 16 },
  navIconBtn: { position: "relative" },
  navBadge: { position: "absolute", top: -2, right: 2, width: 8, height: 8, borderRadius: 4, backgroundColor: "#EF4444", borderWidth: 1, borderColor: "#FFFFFF" },
  navProfileBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(0,0,0,0.03)", padding: 4, borderRadius: 20 },
  navProfileCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#E0F2FE", justifyContent: "center", alignItems: "center", overflow: "hidden" },
  navProfileInitials: { fontSize: 13, fontWeight: "700", color: "#0284C7" },
  navProfileImg: { width: 32, height: 32, borderRadius: 16 },
  logoutBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#FEF2F2", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: "#FCA5A5" },
  logoutBtnText: { fontSize: 12, fontWeight: "600", color: "#EF4444" },
  
  scrollContent: { paddingHorizontal: 14, paddingTop: 16, paddingBottom: 60 },
  
  heroBanner: { backgroundColor: "#EAF5FD", borderRadius: 20, padding: 20, paddingBottom: 24, position: "relative", overflow: "hidden", marginBottom: 16 },
  heroContent: { zIndex: 1, paddingRight: 90 },
  heroBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#FFFFFF", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, alignSelf: "flex-start", marginBottom: 12 },
  heroBadgeText: { fontSize: 11, fontWeight: "700", color: "#0284C7", letterSpacing: 0.5 },
  heroTitle: { fontSize: 22, fontWeight: "800", color: "#0F172A", marginBottom: 6 },
  heroSubtitle: { fontSize: 14, color: "#334155", marginBottom: 2 },
  heroDesc: { fontSize: 13, color: "#64748B", marginBottom: 10 },
  heroEmailRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  heroEmailText: { fontSize: 12, color: "#475569", fontWeight: "500", flexShrink: 1 },
  heroActions: { marginTop: 12 },
  heroEditBtn: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'rgba(2, 132, 199, 0.1)', borderRadius: 10 },
  heroEditBtnText: { color: '#0284C7', fontSize: 12, fontWeight: '600' },
  
  heroImage: { position: "absolute", right: -10, bottom: -10, width: 140, height: 140, opacity: 0.85, zIndex: 0 },
  heroOnlineBadge: { position: "absolute", top: 16, right: 16, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#DCFCE7", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20, zIndex: 2 },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#10B981" },
  onlineText: { fontSize: 11, fontWeight: "700", color: "#059669" },
  
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 },
  statCard: { width: "47.5%", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "rgba(0,0,0,0.04)", shadowColor: "#94A3B8", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 1 },
  statHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  statIconCircle: { width: 38, height: 38, borderRadius: 19, justifyContent: "center", alignItems: "center" },
  statNumber: { fontSize: 22, fontWeight: "800", color: "#0F172A" },
  statLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statLabel: { fontSize: 12, color: "#64748B", fontWeight: "500", flexShrink: 1 },
  
  tabsContainer: { flexDirection: "row", gap: 10, marginBottom: 16 },
  tabBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 13, borderRadius: 14, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "rgba(0,0,0,0.05)" },
  activeTabBtn: { backgroundColor: "#0284C7", borderColor: "#0284C7" },
  tabBtnText: { fontSize: 13, fontWeight: "700", color: "#64748B" },
  activeTabBtnText: { color: "#FFFFFF" },
  
  contentSection: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 16, borderWidth: 1, borderColor: "rgba(0,0,0,0.04)", shadowColor: "#94A3B8", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 1 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: "rgba(0,0,0,0.05)" },
  sectionHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  sectionHeaderIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#F0F9FF", justifyContent: "center", alignItems: "center" },
  sectionTitleText: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  sectionSubtitle: { fontSize: 12, color: "#64748B", marginTop: 1 },
  sectionHeaderRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  refreshBtn: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 5, backgroundColor: "#F0F9FF", borderRadius: 12 },
  refreshBtnText: { color: "#0284C7", fontSize: 12, fontWeight: "600" },
  patientCountPill: { backgroundColor: "#E0F2FE", paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12 },
  patientCountText: { color: "#0284C7", fontSize: 12, fontWeight: "700" },
  viewAllBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "#F0F9FF", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  viewAllBtnText: { color: "#0284C7", fontSize: 12, fontWeight: "700" },
  
  emptyStateContainer: { alignItems: "center", paddingVertical: 48, backgroundColor: "#F8FAFC", borderRadius: 20 },
  emptyStateIconWrapper: { position: "relative", marginBottom: 20 },
  emptyIconBadge: { position: "absolute", bottom: 0, right: -4, width: 24, height: 24, borderRadius: 12, backgroundColor: "#38BDF8", justifyContent: "center", alignItems: "center", borderWidth: 2, borderColor: "#F8FAFC" },
  emptyStateTitle: { fontSize: 16, fontWeight: "700", color: "#0F172A", marginBottom: 8 },
  emptyStateDesc: { fontSize: 14, color: "#64748B", textAlign: "center", maxWidth: "70%" },
  
  // Active Consultation UI
  activeConsultationBox: { backgroundColor: "#F0F9FF", borderRadius: 18, padding: 20, alignItems: "center", borderWidth: 1, borderColor: "#BAE6FD" },
  patientIndicatorRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  pulseDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#0284C7" },
  activePatientTitle: { fontSize: 12, fontWeight: "800", color: "#0284C7", letterSpacing: 0.5 },
  activeToken: { fontSize: 36, fontWeight: "900", color: "#0284C7", marginVertical: 4 },
  activePatientName: { color: '#0F172A', fontSize: 18, fontWeight: '700', marginVertical: 4 },
  activePatientLabel: { fontSize: 12, color: "#64748B" },
  primaryActionBtn: { width: "100%", paddingVertical: 14, borderRadius: 14, alignItems: "center", marginTop: 16 },
  completeBtn: { backgroundColor: "#0284C7" },
  primaryActionBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  activeCalledBox: { backgroundColor: "#F0F9FF", borderRadius: 18, padding: 20, alignItems: "center", borderWidth: 1, borderColor: "#BAE6FD" },
  calledActionRow: { flexDirection: "row", gap: 12, width: "100%", marginTop: 16 },
  halfActionBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  startBtn: { backgroundColor: "#0284C7" },
  skipBtn: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "rgba(0,0,0,0.1)" },
  skipBtnText: { color: "#475569", fontSize: 14, fontWeight: "700" },
  
  callNextBtnEmpty: { marginTop: 24, backgroundColor: "#0284C7", paddingHorizontal: 24, paddingVertical: 14, borderRadius: 14 },
  callNextBtn: { backgroundColor: "#0284C7", paddingHorizontal: 20, paddingVertical: 14, borderRadius: 14, alignItems: "center", marginBottom: 16 },
  callNextBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  
  // Queue list styling
  queueList: { gap: 12 },
  queueItemCard: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: "#F8FAFC", padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "rgba(0,0,0,0.04)" },
  queueItemLeft: { flexDirection: "row", alignItems: "center", gap: 16 },
  tokenBadge: { backgroundColor: "#FFFFFF", width: 50, height: 50, borderRadius: 25, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: "rgba(0,0,0,0.05)", shadowColor: "#000", shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 },
  tokenText: { fontSize: 16, fontWeight: "800", color: "#0284C7" },
  appointmentNum: { fontSize: 15, fontWeight: "700", color: "#0F172A", marginBottom: 4 },
  checkedInTime: { fontSize: 12, color: "#64748B" },
  queueItemRight: { alignItems: "flex-end", gap: 8 },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, fontSize: 11, fontWeight: "700", overflow: "hidden" },
  waitingBadge: { backgroundColor: "#FEF3C7", color: "#D97706" },
  called: { backgroundColor: "#E0F2FE", color: "#0284C7" },
  in_consultation: { backgroundColor: "#DCFCE7", color: "#16A34A" },
  completed: { backgroundColor: "#F1F5F9", color: "#64748B" },
  skipped: { backgroundColor: "#FEE2E2", color: "#EF4444" },
  inlineSkipBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "#FFFFFF", borderRadius: 10, borderWidth: 1, borderColor: "rgba(0,0,0,0.1)" },
  inlineSkipText: { fontSize: 12, color: "#475569", fontWeight: "700" },
  
  // Appointments Styling
  apptCard: { backgroundColor: "#F8FAFC", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "rgba(0,0,0,0.04)" },
  apptCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  apptNumber: { fontSize: 14, fontWeight: "800", color: "#0F172A" },
  apptStatusBadge: { fontSize: 11, fontWeight: "700", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: "hidden" },
  apptScheduled: { backgroundColor: "#E0F2FE", color: "#0284C7" },
  apptCompleted: { backgroundColor: "#DCFCE7", color: "#16A34A" },
  apptCancelled: { backgroundColor: "#FEE2E2", color: "#EF4444" },
  apptPatient: { fontSize: 14, fontWeight: "700", color: "#0F172A", marginBottom: 4 },
  apptDate: { fontSize: 13, color: "#64748B", marginBottom: 6 },
  apptRemarks: { fontSize: 13, color: "#94A3B8", fontStyle: "italic", backgroundColor: "#FFFFFF", padding: 8, borderRadius: 8, marginTop: 4 },
  
  // Footer
  footerContainer: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 40, paddingBottom: 20 },
  footerText: { fontSize: 13, color: "#0284C7", fontWeight: "600", fontStyle: "italic" },
  
  // Form overrides
  formCard: { backgroundColor: "#FFFFFF", borderRadius: 24, padding: 24, borderWidth: 1, borderColor: "rgba(0,0,0,0.05)", shadowColor: "#94A3B8", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 16, elevation: 4, marginBottom: 20 },
  fieldLabel: { fontSize: 14, fontWeight: "600", color: "#334155", marginBottom: 8 },
  pickerWrapper: { borderWidth: 1, borderColor: "rgba(0,0,0,0.1)", borderRadius: 12, backgroundColor: "#F8FAFC", overflow: "hidden", height: 50, justifyContent: "center" },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: "#0F172A", marginBottom: 8 },

  // Doctor Profile - Complete Your Profile redesign
  profilePageWrapper: { flexDirection: "row", gap: 16, marginBottom: 20, flexWrap: "wrap" },
  profileFormCol: { flex: 1, minWidth: 280, backgroundColor: "#FFFFFF", borderRadius: 24, padding: 24, borderWidth: 1, borderColor: "rgba(0,0,0,0.06)", shadowColor: "#94A3B8", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 16, elevation: 4 },
  profileRightCol: { flex: 1, minWidth: 260, gap: 12 },

  profileBadgeRow: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#EFF6FF", alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginBottom: 12 },
  profileBadgeText: { fontSize: 11, fontWeight: "800", color: "#1D4ED8", letterSpacing: 0.8 },

  profileTitle: { fontSize: 26, fontWeight: "900", color: "#0B1F44", marginBottom: 6, letterSpacing: -0.5 },
  profileSubtitle: { fontSize: 13, color: "#64748B", marginBottom: 20, lineHeight: 19 },

  stepRow: { flexDirection: "row", alignItems: "center", marginBottom: 24, gap: 0 },
  stepItemActive: { alignItems: "center", gap: 4 },
  stepItem: { alignItems: "center", gap: 4 },
  stepCircleActive: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#1D4ED8", justifyContent: "center", alignItems: "center" },
  stepCircle: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#E2E8F0", justifyContent: "center", alignItems: "center" },
  stepNumActive: { fontSize: 13, fontWeight: "800", color: "#FFFFFF" },
  stepNum: { fontSize: 13, fontWeight: "700", color: "#94A3B8" },
  stepLabelActive: { fontSize: 10, fontWeight: "700", color: "#1D4ED8", textAlign: "center", maxWidth: 70 },
  stepLabel: { fontSize: 10, fontWeight: "500", color: "#94A3B8", textAlign: "center", maxWidth: 70 },
  stepLine: { flex: 1, height: 2, backgroundColor: "#E2E8F0", marginBottom: 14, marginHorizontal: 4 },

  profileFieldGroup: { marginBottom: 14 },
  profileFieldLabelRow: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  profileFieldLabel: { fontSize: 13, fontWeight: "700", color: "#334155" },
  profilePickerWrapper: { borderWidth: 1.5, borderColor: "#E2E8F0", borderRadius: 12, backgroundColor: "#F8FAFC", overflow: "hidden", height: 50, justifyContent: "center", width: "100%", maxWidth: "100%" },
  profileInput: { marginBottom: 0 },

  profileSaveBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: "#1D4ED8", borderRadius: 16, height: 52, marginTop: 10, shadowColor: "#1D4ED8", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 8 },
  profileSaveBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },

  profileIllustrationBox: { backgroundColor: "#EFF6FF", borderRadius: 20, padding: 20, alignItems: "center", marginBottom: 4 },
  profileIllustrationImg: { width: 130, height: 130, marginBottom: 12 },
  profileQuote: { fontSize: 13, fontStyle: "italic", color: "#1E40AF", textAlign: "center", lineHeight: 20, fontWeight: "600" },

  profileFeatureCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "rgba(0,0,0,0.05)", shadowColor: "#94A3B8", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 1 },
  profileFeatureIcon: { width: 38, height: 38, borderRadius: 19, justifyContent: "center", alignItems: "center" },
  profileFeatureTitle: { fontSize: 13, fontWeight: "800", color: "#0F172A", marginBottom: 2 },
  profileFeatureDesc: { fontSize: 11, color: "#64748B", lineHeight: 16 },

  profileTagline: { textAlign: "center", fontSize: 13, fontStyle: "italic", color: "#0284C7", fontWeight: "700", marginTop: 4 },
  
  // Modal overrides
  modalOverlay: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.6)", justifyContent: "center", alignItems: "center", paddingHorizontal: 16 },
  modalBox: { backgroundColor: "#FFFFFF", borderRadius: 24, padding: 24, width: "100%", maxWidth: 480, shadowColor: "#000", shadowOffset: { width: 0, height: 16 }, shadowOpacity: 0.2, shadowRadius: 24, elevation: 12, maxHeight: "85%" },
  modalHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: "800", color: "#0F172A" },
  modalCloseBtn: { padding: 8, backgroundColor: "#F1F5F9", borderRadius: 12 },
  modalBtnRow: { flexDirection: "row", gap: 12, marginTop: 24 },
  modalCancelBtn: { paddingHorizontal: 20, paddingVertical: 14, borderRadius: 14, backgroundColor: "#F8FAFC", borderWidth: 1, borderColor: "rgba(0,0,0,0.1)" },
  modalCancelText: { color: "#475569", fontSize: 15, fontWeight: "700" },

  // New UI Design Styles matching reference image
  heroBannerCard: { borderRadius: 22, overflow: "hidden", marginBottom: 16, shadowColor: "#0284C7", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 2 },
  heroBannerGradient: { padding: 20, borderRadius: 22 },
  heroMainRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heroLeftInfo: { flex: 1, paddingRight: 12 },
  greetingSubText: { fontSize: 13, color: "#0369A1", fontWeight: "600" },
  greetingNameText: { fontSize: 22, fontWeight: "800", color: "#0F172A", marginVertical: 4 },
  heroDescText: { fontSize: 12, color: "#475569", marginBottom: 12, lineHeight: 18 },
  heroBadgePill: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#FFFFFF", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, alignSelf: "flex-start" },
  heroBadgePillText: { fontSize: 11, fontWeight: "700", color: "#0284C7" },
  heroAvatarWrapper: { width: 85, height: 85, borderRadius: 42.5, backgroundColor: "#FFFFFF", justifyContent: "center", alignItems: "center", padding: 4 },
  heroIllustrationImg: { width: 75, height: 75, borderRadius: 37.5 },

  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 },
  statCardBlue: { width: "48%", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "rgba(0,0,0,0.04)" },
  statCardGreen: { width: "48%", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "rgba(0,0,0,0.04)" },
  statCardPurple: { width: "48%", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "rgba(0,0,0,0.04)" },
  statCardPink: { width: "48%", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "rgba(0,0,0,0.04)" },
  statTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  statIconBox: { width: 36, height: 36, borderRadius: 18, justifyContent: "center", alignItems: "center" },
  statCount: { fontSize: 22, fontWeight: "800", color: "#0F172A" },

  queueBannerCard: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: "#FFFFFF", padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "rgba(0,0,0,0.04)" },
  queueBannerLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  queueIconBox: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#E0F2FE", justifyContent: "center", alignItems: "center" },
  queueBannerTitle: { fontSize: 15, fontWeight: "700", color: "#0F172A" },
  queueBannerSub: { fontSize: 12, color: "#0284C7", marginTop: 2, fontWeight: "500" },

  bottomTabBar: { position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "rgba(0,0,0,0.06)", paddingVertical: 8, paddingHorizontal: 12, justifyContent: "space-around" },
  tabItem: { alignItems: "center", justifyContent: "center", paddingVertical: 4, flex: 1 },
  tabLabel: { fontSize: 11, color: "#94A3B8", marginTop: 2, fontWeight: "500" },
  tabLabelActive: { color: "#0284C7", fontWeight: "700" },
  tabActiveIndicator: { width: 4, height: 4, borderRadius: 2, backgroundColor: "#0284C7", marginTop: 2 },

  profileSummaryHeader: { alignItems: "center", paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: "rgba(0,0,0,0.05)", marginBottom: 16 },
  profileAvatarCircle: { width: 70, height: 70, borderRadius: 35, backgroundColor: "#E0F2FE", justifyContent: "center", alignItems: "center", marginBottom: 10, overflow: "hidden" },
  profileLargeImg: { width: 70, height: 70, borderRadius: 35 },
  profileNameText: { fontSize: 18, fontWeight: "800", color: "#0F172A" },
  profileIdText: { fontSize: 12, color: "#64748B", marginTop: 2, marginBottom: 10 },
  editProfilePillBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#F0F9FF", paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: "#BAE6FD" },
  editProfilePillText: { fontSize: 12, color: "#0284C7", fontWeight: "700" },

  personalInfoSection: { gap: 10 },
  personalInfoTitle: { fontSize: 14, fontWeight: "700", color: "#0F172A", marginBottom: 4 },
  infoRowItem: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "rgba(0,0,0,0.03)" },
  infoRowLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  infoRowLabel: { fontSize: 13, color: "#64748B" },
  infoRowVal: { fontSize: 13, fontWeight: "600", color: "#0F172A" },
});
