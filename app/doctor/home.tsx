import React, { useState, useEffect } from "react";

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Image,
  Alert,
  TextInput,
  Platform,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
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
import { getDoctorByAccountId, DoctorResponse, createDoctorProfile, updateDoctorProfile, updateMyPresenceStatus } from "../../src/services/DoctorService";
import { subscribeTopic, unsubscribeTopic } from "../../src/services/websocket";

import {
  getAllHospitals,
  getPublicHospitals,
  HospitalResponse,
} from "../../src/services/HospitalService";
import { getDepartmentsByHospital, getPublicDepartmentsByHospital, DepartmentResponse } from "../../src/services/DepartmentService";
import { getAppointmentsByDoctor, AppointmentResponse } from "../../src/services/AppointmentService";
import CustomInput from "../../src/components/inputs/CustomInput";
import CustomSelect from "../../src/components/inputs/CustomSelect";
import PrimaryButton from "../../src/components/buttons/PrimaryButton";
import { createMedicalRecord, getPatientMedicalRecords, MedicalRecordResponse } from "../../src/services/MedicalRecordService";
import { createPrescription, updatePrescription, getPatientPrescriptions, PrescriptionResponse } from "../../src/services/PrescriptionService";
import {
  saveVisit,
  getConsultationByAppointmentId,
  startConsultationApi,
  completeConsultationApi,
  ConsultationResponse,
} from "../../src/services/ConsultationService";
import { InlineAlert } from "../../src/components/ui/InlineAlert";
import { generateInvoice } from "../../src/services/BillingService";
import {
  getTodayQueueByDoctor,
  callNextPatient,
  startConsultation,
  completeConsultation,
  skipQueuePatient,
  recallQueue,
  QueueResponse,
} from "../../src/services/QueueService";
import { NotificationBell } from "../../src/components/ui/NotificationBell";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";
import FloatingChatWidget from "../../src/components/ui/FloatingChatWidget";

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
  const [existingPrescription, setExistingPrescription] = useState<PrescriptionResponse | null>(null);
  const [isOnlineState, setIsOnlineState] = useState(true);
  const [updatingPresence, setUpdatingPresence] = useState(false);
  const [actionLoadingQueueId, setActionLoadingQueueId] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [visitRemarks, setVisitRemarks] = useState("");
  const [medicines, setMedicines] = useState<PrescriptionMedicineItem[]>([createEmptyMedicine()]);
  const [submittingClinical, setSubmittingClinical] = useState(false);
  const [clinicalModalError, setClinicalModalError] = useState<string | null>(null);
  const [clinicalModalWarning, setClinicalModalWarning] = useState<string | null>(null);
  const [diagnosisError, setDiagnosisError] = useState<string | null>(null);
  const [visitRemarksError, setVisitRemarksError] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<AppointmentResponse[]>([]);
  const [activeTab, setActiveTab] = useState<"home" | "appointments" | "records" | "profile">("home");
  const [recordsSearchQuery, setRecordsSearchQuery] = useState("");
  const [recordsFilterStatus, setRecordsFilterStatus] = useState<"ALL" | "COMPLETED" | "CONFIRMED" | "CANCELLED" | "IN_PROGRESS">("ALL");
  const [queueSearchQuery, setQueueSearchQuery] = useState("");

  const [needsProfile, setNeedsProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [createProfileError, setCreateProfileError] = useState<string | null>(null);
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
  const [editProfileError, setEditProfileError] = useState<string | null>(null);
  const [editSpecializationError, setEditSpecializationError] = useState<string | null>(null);
  const [editLicenseError, setEditLicenseError] = useState<string | null>(null);

  // View Record Modal state
  const [showViewRecordModal, setShowViewRecordModal] = useState(false);
  const [viewRecordData, setViewRecordData] = useState<{ records: MedicalRecordResponse[]; prescriptions: PrescriptionResponse[]; patientName: string; appointmentNumber: string } | null>(null);
  const [loadingViewRecord, setLoadingViewRecord] = useState(false);
  const [viewRecordError, setViewRecordError] = useState<string | null>(null);

  // Full queue (including completed) for mapping appointments to queue IDs
  const [fullQueue, setFullQueue] = useState<QueueResponse[]>([]);

  // Doctor Blocked Alert Modal state
  const [isBlockedModalVisible, setIsBlockedModalVisible] = useState(false);
  const [blockAlertMessage, setBlockAlertMessage] = useState<string>("");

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

        if (foundProfile.status === "SUSPENDED" || foundProfile.status === "INACTIVE") {
          setIsBlockedModalVisible(true);
          setBlockAlertMessage(
            "Your doctor account has been blocked or suspended by the hospital administrator. You cannot accept new patient consultations or appointments until further notice."
          );
        }

        if (foundProfile.hospitalId) {
          await setSelectedHospitalId(foundProfile.hospitalId);
        }

        try {
          const doctorQueue = await getTodayQueueByDoctor(foundProfile.id);
          // Keep full queue for mapping appointments to queue items in Records tab
          setFullQueue(doctorQueue);
          // The dashboard queue is an active-work queue, not today's history.
          // Completed/skipped/cancelled records must not count as patients currently in queue.
          setQueue(doctorQueue.filter((item) =>
            item.queueStatus === "WAITING" ||
            item.queueStatus === "CALLED" ||
            item.queueStatus === "IN_CONSULTATION"
          ));
        } catch {
          setQueue([]);
          setFullQueue([]);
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

  // Real-time notification subscription to detect account block while on screen
  useEffect(() => {
    let active = true;
    let notifTopic = "";

    const setupNotifWs = async () => {
      const session = await getUserSession();
      if (!session?.id || !active) return;
      notifTopic = `/topic/notifications/${session.id}`;

      try {
        await subscribeTopic(notifTopic, (message: any) => {
          if (!active) return;
          const title = message?.title || "";
          const msg = message?.message || "";
          if (
            title.toLowerCase().includes("blocked") ||
            msg.toLowerCase().includes("blocked") ||
            msg.toLowerCase().includes("suspended")
          ) {
            setIsBlockedModalVisible(true);
            setBlockAlertMessage(msg || "Your doctor account has been blocked by the hospital administration.");
            Toast.show({
              type: "error",
              text1: "Account Blocked",
              text2: "Your doctor account has been blocked by admin.",
            });
            void loadData(false);
          } else if (title.toLowerCase().includes("unblocked") || msg.toLowerCase().includes("unblocked")) {
            setIsBlockedModalVisible(false);
            Toast.show({
              type: "success",
              text1: "Account Unblocked",
              text2: "Your doctor account has been reactivated.",
            });
            void loadData(false);
          }
        });
      } catch (wsErr) {
        console.warn("Doctor notification ws subscription failed:", wsErr);
      }
    };

    void setupNotifWs();

    return () => {
      active = false;
      if (notifTopic) {
        unsubscribeTopic(notifTopic);
      }
    };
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
    if (!profile || !sessionUser) return;
    setEditProfileError(null);
    setEditSpecializationError(null);
    setEditLicenseError(null);

    let hasValidationError = false;
    if (!editSpecialization.trim()) {
      setEditSpecializationError("Specialization is required.");
      hasValidationError = true;
    }
    if (!editLicense.trim()) {
      setEditLicenseError("License number is required.");
      hasValidationError = true;
    }
    if (hasValidationError) {
      setEditProfileError("Please fill in all required fields before saving.");
      return;
    }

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
      const msg = err?.response?.data?.message || err?.message || "Please try again.";
      setEditProfileError(msg);
      Toast.show({ type: "error", text1: "Update Failed", text2: msg });
    } finally {
      setSavingEdit(false);
    }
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

  const toggleOnlinePresence = async () => {
    try {
      setUpdatingPresence(true);
      const newStatus = !isOnlineState;
      await updateMyPresenceStatus(newStatus);
      setIsOnlineState(newStatus);
      Toast.show({
        type: "success",
        text1: "Status Updated",
        text2: `You are now marked ${newStatus ? "Online" : "Offline"}.`,
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Presence Update Failed",
        text2: err?.response?.data?.message || err?.message || "Failed to update presence status.",
      });
    } finally {
      setUpdatingPresence(false);
    }
  };

  const handleStartConsultation = async (queueId: string) => {
    try {
      setActionLoadingQueueId(queueId);
      await startConsultation(queueId);
      Toast.show({ type: "success", text1: "Consultation Started" });
      await loadData(false);
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Error", text2: err?.response?.data?.message || err?.message || "Failed." });
    } finally {
      setActionLoadingQueueId(null);
    }
  };

  const openClinicalModal = async (queueItem: QueueResponse) => {
    try {
      setLoading(true);
      setClinicalModalError(null);
      setClinicalModalWarning(null);
      setDiagnosisError(null);
      setVisitRemarksError(null);
      setConsultQueueItem(queueItem);
      setDiagnosis("");
      setClinicalNotes("");
      setVisitRemarks("");
      setMedicines([createEmptyMedicine()]);
      setExistingPrescription(null);

      if (queueItem.appointmentId) {
        try {
          const [c, patientRx, patientRecords] = await Promise.all([
            getConsultationByAppointmentId(queueItem.appointmentId).catch(() => null),
            queueItem.patientId ? getPatientPrescriptions(queueItem.patientId).catch(() => []) : Promise.resolve([]),
            queueItem.patientId ? getPatientMedicalRecords(queueItem.patientId).catch(() => []) : Promise.resolve([]),
          ]);

          if (c) {
            setActiveConsultationRecord(c);
            if (c.remarks) setVisitRemarks(c.remarks);
          } else {
            setActiveConsultationRecord(null);
          }

          const rxList = Array.isArray(patientRx) ? patientRx : [];
          const matchedRx = rxList.find((r) => String(r.appointmentId) === String(queueItem.appointmentId));
          if (matchedRx) {
            setExistingPrescription(matchedRx);
            if (matchedRx.medicines && matchedRx.medicines.length > 0) {
              setMedicines(
                matchedRx.medicines.map((m, idx) => ({
                  id: m.id || `med-${idx}`,
                  medicineName: m.medicineName || "",
                  dosage: m.dosage || "",
                  frequency: m.frequency || "",
                  duration: m.duration || "",
                  instructions: m.instructions || "",
                  timing: [],
                  foodTiming: "",
                }))
              );
            }
          }

          const recordsList = Array.isArray(patientRecords) ? patientRecords : [];
          const matchedRec = recordsList.find((r) => String(r.appointmentId) === String(queueItem.appointmentId));
          if (matchedRec) {
            if (matchedRec.diagnosis) setDiagnosis(matchedRec.diagnosis);
            if (matchedRec.notes) setClinicalNotes(matchedRec.notes);
          }
        } catch (preloadErr) {
          console.warn("Could not preload existing clinical records:", preloadErr);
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
    setClinicalModalError(null);
    setClinicalModalWarning(null);
    setDiagnosisError(null);
    setVisitRemarksError(null);

    let hasValidationError = false;
    if (!diagnosis.trim()) {
      setDiagnosisError("Diagnosis is required.");
      hasValidationError = true;
    }
    if (!visitRemarks.trim()) {
      setVisitRemarksError("Visit summary remarks are required.");
      hasValidationError = true;
    }

    if (hasValidationError) {
      setClinicalModalError("Please complete all required fields (marked with *).");
      return;
    }

    try {
      setSubmittingClinical(true);

      if (!consultQueueItem.patientId) {
        throw new Error("Patient ID is missing for this consultation.");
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

          if (existingPrescription?.id) {
            await updatePrescription(existingPrescription.id, {
              appointmentId: consultQueueItem.appointmentId,
              medicalRecordId: createdRecord.id,
              instructions: visitRemarks.trim() || undefined,
              medicines: rxPayload,
            });
          } else {
            await createPrescription({
              appointmentId: consultQueueItem.appointmentId,
              medicalRecordId: createdRecord.id,
              instructions: visitRemarks.trim() || undefined,
              medicines: rxPayload,
            });
          }
        } catch (rxErr: any) {
          prescriptionFailed = true;
          rxErrorMessage = rxErr?.response?.data?.message || rxErr?.message || "Prescription creation failed.";
          setClinicalModalWarning(`Medical record saved, but prescription failed: ${rxErrorMessage}`);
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
        try {
          const freshConsult = await getConsultationByAppointmentId(consultQueueItem.appointmentId);
          consultId = freshConsult.id;
        } catch {
          // If consultation doesn't exist yet, start it via backend API
          try {
            const started = await startConsultationApi({
              appointmentId: consultQueueItem.appointmentId,
              remarks: visitRemarks.trim() || "Clinical consultation",
            });
            consultId = started.id;
            setActiveConsultationRecord(started);
          } catch (startErr: any) {
            console.warn("Could not start consultation record:", startErr?.message);
          }
        }
      }

      // 4. Save Visit Summary
      if (consultId) {
        try {
          await saveVisit(consultId, visitRemarks.trim());
        } catch (saveVisitErr: any) {
          console.warn("Save visit warning:", saveVisitErr?.message);
        }
      }

      // 5. Complete Queue & Consultation
      // Verify if consultQueueItem has a real queue item ID in the active queue table
      const isActualQueueId =
        consultQueueItem.id &&
        consultQueueItem.id !== consultQueueItem.appointmentId &&
        fullQueue.some((q) => String(q.id) === String(consultQueueItem.id));

      let consultationCompleted = false;

      if (isActualQueueId) {
        try {
          await completeConsultation(consultQueueItem.id);
          consultationCompleted = true;
        } catch (queueErr: any) {
          console.warn("Queue completion failed (falling back to consultation API):", queueErr?.message);
        }
      }

      // If queue completion was skipped or failed (e.g. appointment from Records tab where Queue entry not found),
      // complete consultation and appointment directly via the consultation API
      if (!consultationCompleted && consultId) {
        try {
          await completeConsultationApi(consultId, visitRemarks.trim());
          consultationCompleted = true;
        } catch (consultCompErr: any) {
          console.warn("Consultation complete API warning:", consultCompErr?.message);
        }
      }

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
      const errMsg = err?.response?.data?.message || err?.message || "Failed to submit clinical workflow.";
      setClinicalModalError(errMsg);
      Toast.show({ type: "error", text1: "Completion Failed", text2: errMsg });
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
    return (
      <LoadingIndicator
        message="Loading Doctor Clinical Portal..."
        color="#2563EB"
        fullScreen={true}
        variant="all"
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      {/* Top Navbar */}
      <View style={styles.navbar}>
        <View style={styles.navLeft}>
          <View style={styles.navLogoBadge}>
            <Ionicons name="medical" size={20} color="#2563EB" />
          </View>
          <View>
            <View style={{ flexDirection: "row", alignItems: "baseline" }}>
              <Text style={styles.navLogoTextBold}>Health</Text>
              <Text style={styles.navLogoTextBlue}>Nexus</Text>
            </View>
            <Text style={styles.navSubtext}>Doctor Clinical Portal</Text>
          </View>
        </View>
        <View style={styles.navRight}>
          <TouchableOpacity
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 20,
              backgroundColor: isOnlineState ? "#ECFDF5" : "#F1F5F9",
              borderWidth: 1,
              borderColor: isOnlineState ? "#A7F3D0" : "#CBD5E1",
              marginRight: 6,
              gap: 5,
            }}
            onPress={toggleOnlinePresence}
            disabled={updatingPresence}
            activeOpacity={0.7}
          >
            {updatingPresence ? (
              <ActivityIndicator size="small" color={isOnlineState ? "#059669" : "#64748B"} />
            ) : (
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: isOnlineState ? "#10B981" : "#94A3B8",
                }}
              />
            )}
            <Text
              style={{
                fontSize: 12,
                fontWeight: "700",
                color: isOnlineState ? "#065F46" : "#475569",
              }}
            >
              {isOnlineState ? "Online" : "Offline"}
            </Text>
          </TouchableOpacity>

          <NotificationBell portalRole="doctor" size={22} color="#0284c7" />
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
            <Ionicons name="log-out-outline" size={17} color="#DC2626" />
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

              {/* Hospital Select */}
              <CustomSelect
                label="Select Hospital *"
                value={selectedHospitalId}
                placeholder="Select Hospital"
                options={hospitals.map((h) => ({
                  label: h.hospitalName,
                  value: h.id,
                }))}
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
              />

              {/* Department Select */}
              <CustomSelect
                label="Select Department *"
                value={selectedDepartmentId}
                placeholder="Select Department"
                disabled={!selectedHospitalId}
                options={departments.map((d) => ({
                  label: d.departmentName,
                  value: d.id,
                }))}
                onValueChange={(value) => setSelectedDepartmentId(value)}
              />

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
                {/* Hero Card matching clean modern design */}
                <View style={styles.heroBannerCard}>
                  <LinearGradient
                    colors={["#1E40AF", "#2563EB", "#3B82F6"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.heroBannerGradient}
                  >
                    <View style={styles.heroMainRow}>
                      <View style={styles.heroLeftInfo}>
                        <View style={styles.heroBadgePill}>
                          <Ionicons name="shield-checkmark" size={13} color="#2563EB" />
                          <Text style={styles.heroBadgePillText}>Verified Physician Console</Text>
                        </View>
                        <Text style={styles.greetingSubText}>Good Morning, Doctor</Text>
                        <Text style={styles.greetingNameText} numberOfLines={1}>
                          {profile ? `Dr. ${profile.accountName || profile.firstName || "Doctor"}` : sessionUser?.name ? `Dr. ${sessionUser.name}` : "Dr. Clinician"}
                        </Text>
                        <View style={styles.specializationPillRow}>
                          <Text style={styles.specializationPill}>
                            {profile?.specialization || "General Medicine"}
                          </Text>
                          {profile?.qualification && (
                            <Text style={styles.qualificationPill}>
                              {profile.qualification}
                            </Text>
                          )}
                        </View>
                        {profile?.hospitalName ? (
                          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
                            <Ionicons name="business-outline" size={14} color="rgba(255,255,255,0.8)" />
                            <Text style={{ color: "rgba(255,255,255,0.9)", fontSize: 13, fontWeight: "500", marginLeft: 5 }} numberOfLines={1}>
                              {profile.hospitalName}
                            </Text>
                          </View>
                        ) : null}
                        <Text style={styles.heroDescText} numberOfLines={2}>
                          Ready for today's clinical consultations and patient queues.
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.heroAvatarWrapper}
                        onPress={() => router.push("/doctor/edit-profile")}
                        activeOpacity={0.85}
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
                        <View style={styles.heroEditPillBadge}>
                          <Ionicons name="camera" size={10} color="#FFFFFF" />
                        </View>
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
                      <Ionicons name="people" size={22} color="#2563EB" />
                    </View>
                    <View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={styles.queueBannerTitle}>Today's Clinical Queue</Text>
                        {queue.length > 0 && (
                          <View style={styles.queueCountBadge}>
                            <Text style={styles.queueCountBadgeText}>{queue.length} Active</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.queueBannerSub}>
                        {queue.length === 0 ? "No patients waiting in queue right now" : `${getWaitingCount()} waiting • ${getInConsultationCount()} in consultation`}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.queueBannerRightArrow}>
                    <Ionicons name="chevron-forward" size={18} color="#2563EB" />
                  </View>
                </TouchableOpacity>
              </>
            )}

            {activeTab === "appointments" && (
              <View style={styles.contentSection}>
                {/* Header card with gradient/clean surface */}
                <View style={styles.pageHeaderCard}>
                  <View style={styles.pageHeaderLeft}>
                    <View style={styles.pageHeaderIconBox}>
                      <Ionicons name="people" size={22} color="#0284C7" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <Text style={styles.pageHeaderTitle}>Clinical Queue</Text>
                        <View style={styles.liveQueueChip}>
                          <View style={styles.pulseDot} />
                          <Text style={styles.liveQueueChipText}>LIVE QUEUE</Text>
                        </View>
                      </View>
                      <Text style={styles.pageHeaderSubtitle}>
                        Patients registered & waiting for consultation
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity style={styles.refreshIconBtn} onPress={onRefresh} activeOpacity={0.7}>
                    <Ionicons name="refresh" size={16} color="#0284C7" />
                    <Text style={styles.refreshIconBtnText}>Refresh</Text>
                  </TouchableOpacity>
                </View>

                {/* Queue Summary Quick-Pills */}
                <View style={styles.queueStatsRow}>
                  <View style={styles.queueStatPill}>
                    <Text style={styles.queueStatPillNumber}>{getWaitingCount()}</Text>
                    <Text style={styles.queueStatPillLabel}>Waiting</Text>
                  </View>
                  <View style={[styles.queueStatPill, { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" }]}>
                    <Text style={[styles.queueStatPillNumber, { color: "#2563EB" }]}>{getInConsultationCount()}</Text>
                    <Text style={[styles.queueStatPillLabel, { color: "#1D4ED8" }]}>In Progress</Text>
                  </View>
                  <View style={[styles.queueStatPill, { backgroundColor: "#F0FDF4", borderColor: "#BBF7D0" }]}>
                    <Text style={[styles.queueStatPillNumber, { color: "#16A34A" }]}>{getCompletedCount()}</Text>
                    <Text style={[styles.queueStatPillLabel, { color: "#15803D" }]}>Completed</Text>
                  </View>
                  <View style={[styles.queueStatPill, { backgroundColor: "#F8FAFC", borderColor: "#E2E8F0" }]}>
                    <Text style={[styles.queueStatPillNumber, { color: "#475569" }]}>{queue.length}</Text>
                    <Text style={styles.queueStatPillLabel}>Total in Queue</Text>
                  </View>
                </View>

                {/* Active Consultation Spotlight Banner */}
                {activeConsultation ? (
                  <View style={styles.activeConsultationBox}>
                    <View style={styles.activeConsultationHeader}>
                      <View style={styles.patientIndicatorRow}>
                        <View style={styles.pulseDot} />
                        <Text style={styles.activePatientTitle}>CONSULTATION IN PROGRESS</Text>
                      </View>
                      <View style={styles.activeTokenBadge}>
                        <Text style={styles.activeTokenBadgeText}>Token #{activeConsultation.tokenNumber}</Text>
                      </View>
                    </View>

                    <View style={styles.activeConsultationBody}>
                      <View style={styles.activeAvatarCircle}>
                        <Ionicons name="person" size={26} color="#0284C7" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.activePatientNameText}>
                          {activeConsultation.patientName || "Consultation Patient"}
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 3 }}>
                          <Text style={styles.activePatientSubDetail}>
                            Ref: {activeConsultation.appointmentNumber || activeConsultation.id?.slice(0, 8)}
                          </Text>
                          {activeConsultation.departmentName && (
                            <Text style={styles.activePatientSubDetail}>
                              • {activeConsultation.departmentName}
                            </Text>
                          )}
                        </View>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={styles.activeCompleteActionBtn}
                      onPress={() => openClinicalModal(activeConsultation)}
                      activeOpacity={0.88}
                    >
                      <Ionicons name="document-text" size={17} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.activeCompleteActionBtnText}>Enter Clinical Notes & Complete</Text>
                      <Ionicons name="arrow-forward" size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />
                    </TouchableOpacity>
                  </View>
                ) : calledPatient ? (
                  <View style={styles.activeCalledBox}>
                    <View style={styles.activeConsultationHeader}>
                      <View style={styles.calledIndicatorRow}>
                        <Ionicons name="megaphone" size={14} color="#D97706" style={{ marginRight: 6 }} />
                        <Text style={styles.calledPatientTitle}>PATIENT CALLED TO DESK</Text>
                      </View>
                      <View style={[styles.activeTokenBadge, { backgroundColor: "#FEF3C7", borderColor: "#FCD34D" }]}>
                        <Text style={[styles.activeTokenBadgeText, { color: "#B45309" }]}>Token #{calledPatient.tokenNumber}</Text>
                      </View>
                    </View>

                    <View style={styles.activeConsultationBody}>
                      <View style={[styles.activeAvatarCircle, { backgroundColor: "#FEF3C7" }]}>
                        <Ionicons name="person" size={26} color="#D97706" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.activePatientNameText}>
                          {calledPatient.patientName || "Called Patient"}
                        </Text>
                        <Text style={styles.activePatientSubDetail}>
                          Appointment Ref: {calledPatient.appointmentNumber || calledPatient.id?.slice(0, 8)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.calledActionRow}>
                      <TouchableOpacity
                        style={[styles.calledBtn, styles.startConsultBtn]}
                        onPress={() => handleStartConsultation(calledPatient.id)}
                        disabled={actionLoadingQueueId === calledPatient.id}
                        activeOpacity={0.85}
                      >
                        {actionLoadingQueueId === calledPatient.id ? (
                          <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />
                        ) : (
                          <Ionicons name="medkit" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                        )}
                        <Text style={styles.startConsultBtnText}>
                          {actionLoadingQueueId === calledPatient.id ? "Starting..." : "Start Consultation"}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.calledBtn, styles.skipConsultBtn]}
                        onPress={() => handleSkipPatient(calledPatient.id)}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="play-skip-forward-outline" size={15} color="#64748B" style={{ marginRight: 4 }} />
                        <Text style={styles.skipConsultBtnText}>Skip</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}

                {/* Primary Call Next Patient Banner if Doctor is Idle */}
                {!activeConsultation && !calledPatient && queue.filter(q => q.queueStatus === "WAITING").length > 0 && (
                  <TouchableOpacity style={styles.callNextBannerBtn} onPress={handleCallNext} activeOpacity={0.88}>
                    <LinearGradient
                      colors={["#0284C7", "#0369A1"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.callNextGradient}
                    >
                      <View style={styles.callNextIconContainer}>
                        <Ionicons name="megaphone" size={20} color="#FFFFFF" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.callNextTitle}>Call Next Patient to Desk</Text>
                        <Text style={styles.callNextSub}>
                          {queue.filter(q => q.queueStatus === "WAITING").length} patient(s) waiting in queue
                        </Text>
                      </View>
                      <View style={styles.callNextArrowCircle}>
                        <Ionicons name="chevron-forward" size={18} color="#0284C7" />
                      </View>
                    </LinearGradient>
                  </TouchableOpacity>
                )}

                {/* Queue Content State */}
                {queue.length === 0 ? (
                  <View style={styles.emptyCardContainer}>
                    <View style={styles.emptyIllustrationBox}>
                      <View style={styles.emptyCircleOuter}>
                        <View style={styles.emptyCircleInner}>
                          <Ionicons name="calendar-outline" size={42} color="#0284C7" />
                        </View>
                      </View>
                    </View>
                    <Text style={styles.emptyCardTitle}>No Upcoming Appointments</Text>
                    <Text style={styles.emptyCardDesc}>
                      Your consultation queue is currently empty. As patients check in at the reception desk, they will automatically appear here.
                    </Text>
                    
                    <View style={styles.emptyActionRow}>
                      <TouchableOpacity style={styles.emptyRefreshBtn} onPress={onRefresh} activeOpacity={0.85}>
                        <Ionicons name="refresh" size={15} color="#0284C7" style={{ marginRight: 6 }} />
                        <Text style={styles.emptyRefreshBtnText}>Check for New Patients</Text>
                      </TouchableOpacity>

                      {!activeConsultation && !calledPatient && (
                        <TouchableOpacity style={styles.emptyCallNextBtn} onPress={handleCallNext} activeOpacity={0.85}>
                          <Ionicons name="megaphone-outline" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                          <Text style={styles.emptyCallNextBtnText}>Call Next Patient</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                ) : (
                  <View style={styles.queueCardList}>
                    <View style={styles.queueListHeader}>
                      <Text style={styles.queueListSectionTitle}>Patients in Line ({queue.length})</Text>
                      <Text style={styles.queueListSectionMeta}>Real-time updates</Text>
                    </View>

                    {queue.map((item, index) => {
                      const isWaiting = item.queueStatus === "WAITING";
                      const isCalled = item.queueStatus === "CALLED";
                      const isInConsult = item.queueStatus === "IN_CONSULTATION";
                      const isSkipped = item.queueStatus === "SKIPPED" || item.queueStatus === "NO_SHOW" || item.queueStatus === "CANCELLED";

                      return (
                        <View
                          key={item.id}
                          style={[
                            styles.queuePatientCard,
                            isInConsult && styles.queuePatientCardActive,
                            isCalled && styles.queuePatientCardCalled,
                          ]}
                        >
                          {/* Left Column: Token Badge */}
                          <View style={styles.queueCardLeft}>
                            <View style={[styles.queueTokenBadge, isInConsult && { backgroundColor: "#0284C7" }, isCalled && { backgroundColor: "#D97706" }]}>
                              <Text style={[styles.queueTokenNumber, (isInConsult || isCalled) && { color: "#FFFFFF" }]}>
                                #{item.tokenNumber}
                              </Text>
                              <Text style={[styles.queueTokenLabel, (isInConsult || isCalled) && { color: "rgba(255,255,255,0.8)" }]}>
                                TOKEN
                              </Text>
                            </View>
                          </View>

                          {/* Middle: Patient Information */}
                          <View style={styles.queueCardMiddle}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                              <Text style={styles.queuePatientNameText} numberOfLines={1}>
                                {item.patientName || "Patient"}
                              </Text>
                              {isInConsult && (
                                <View style={styles.inConsultBadge}>
                                  <Text style={styles.inConsultBadgeText}>Current</Text>
                                </View>
                              )}
                            </View>

                            <View style={styles.queuePatientMetaRow}>
                              <Ionicons name="receipt-outline" size={12} color="#64748B" />
                              <Text style={styles.queuePatientMetaText}>
                                Ref: {item.appointmentNumber || item.id?.slice(0, 8)}
                              </Text>
                              {item.appointmentTime && (
                                <>
                                  <Text style={styles.queueDotDivider}>•</Text>
                                  <Ionicons name="time-outline" size={12} color="#64748B" />
                                  <Text style={styles.queuePatientMetaText}>{item.appointmentTime}</Text>
                                </>
                              )}
                            </View>
                          </View>

                          {/* Right: Status Pill & Actions */}
                          <View style={styles.queueCardRight}>
                            <View
                              style={[
                                styles.statusPill,
                                isWaiting && styles.statusPillWaiting,
                                isCalled && styles.statusPillCalled,
                                isInConsult && styles.statusPillConsult,
                                isSkipped && styles.statusPillSkipped,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.statusPillText,
                                  isWaiting && { color: "#0284C7" },
                                  isCalled && { color: "#B45309" },
                                  isInConsult && { color: "#1D4ED8" },
                                  isSkipped && { color: "#DC2626" },
                                ]}
                              >
                                {item.queueStatus || "WAITING"}
                              </Text>
                            </View>

                            <View style={styles.queueRowActionBtns}>
                              {(isWaiting || isCalled) && (
                                <TouchableOpacity
                                  style={styles.cardSkipBtn}
                                  onPress={() => handleSkipPatient(item.id)}
                                  activeOpacity={0.8}
                                >
                                  <Ionicons name="play-skip-forward-outline" size={13} color="#64748B" />
                                  <Text style={styles.cardSkipBtnText}>Skip</Text>
                                </TouchableOpacity>
                              )}

                              {isSkipped && (
                                <TouchableOpacity
                                  style={styles.cardRecallBtn}
                                  onPress={() => handleRecallPatient(item.id)}
                                  activeOpacity={0.8}
                                >
                                  <Ionicons name="refresh-outline" size={13} color="#0284C7" />
                                  <Text style={styles.cardRecallBtnText}>Recall</Text>
                                </TouchableOpacity>
                              )}
                            </View>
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
                {/* Header card with quick search and refresh */}
                <View style={styles.pageHeaderCard}>
                  <View style={styles.pageHeaderLeft}>
                    <View style={[styles.pageHeaderIconBox, { backgroundColor: "#EFF6FF" }]}>
                      <Ionicons name="document-text" size={22} color="#2563EB" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pageHeaderTitle}>Medical Records</Text>
                      <Text style={styles.pageHeaderSubtitle}>
                        Consultation histories, diagnoses & patient clinical summaries
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity style={styles.refreshIconBtn} onPress={onRefresh} activeOpacity={0.7}>
                    <Ionicons name="refresh" size={16} color="#2563EB" />
                    <Text style={[styles.refreshIconBtnText, { color: "#2563EB" }]}>Refresh</Text>
                  </TouchableOpacity>
                </View>

                {/* Quick Search and Filter Bar */}
                <View style={styles.recordsSearchContainer}>
                  <View style={styles.recordsSearchBar}>
                    <Ionicons name="search" size={16} color="#64748B" style={{ marginRight: 8 }} />
                    <TextInput
                      style={styles.recordsSearchInput}
                      placeholder="Search patient name, appointment ref..."
                      placeholderTextColor="#94A3B8"
                      value={recordsSearchQuery}
                      onChangeText={setRecordsSearchQuery}
                    />
                    {recordsSearchQuery.length > 0 && (
                      <TouchableOpacity onPress={() => setRecordsSearchQuery("")} style={{ padding: 4 }}>
                        <Ionicons name="close-circle" size={16} color="#94A3B8" />
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Filter Status Chips */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipScroll}>
                    {(["ALL", "COMPLETED", "CONFIRMED", "IN_PROGRESS", "CANCELLED"] as const).map((filterKey) => {
                      const isSelected = recordsFilterStatus === filterKey;
                      const count = filterKey === "ALL"
                        ? appointments.length
                        : appointments.filter(a => a.appointmentStatus === filterKey).length;

                      return (
                        <TouchableOpacity
                          key={filterKey}
                          style={[styles.filterChip, isSelected && styles.filterChipSelected]}
                          onPress={() => setRecordsFilterStatus(filterKey)}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.filterChipText, isSelected && styles.filterChipTextSelected]}>
                            {filterKey === "ALL" ? "All Records" : filterKey}
                          </Text>
                          <View style={[styles.filterChipCount, isSelected && styles.filterChipCountSelected]}>
                            <Text style={[styles.filterChipCountText, isSelected && styles.filterChipCountTextSelected]}>
                              {count}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Records Listing or Empty State */}
                {(() => {
                  const filteredRecords = appointments.filter((appt) => {
                    const matchesFilter = recordsFilterStatus === "ALL" || appt.appointmentStatus === recordsFilterStatus;
                    const matchesSearch = !recordsSearchQuery.trim() ||
                      (appt.patientName && appt.patientName.toLowerCase().includes(recordsSearchQuery.toLowerCase())) ||
                      (appt.appointmentNumber && appt.appointmentNumber.toLowerCase().includes(recordsSearchQuery.toLowerCase()));
                    return matchesFilter && matchesSearch;
                  });

                  if (filteredRecords.length === 0) {
                    return (
                      <View style={styles.emptyCardContainer}>
                        <View style={styles.emptyIllustrationBox}>
                          <View style={[styles.emptyCircleOuter, { backgroundColor: "#EFF6FF" }]}>
                            <View style={[styles.emptyCircleInner, { backgroundColor: "#DBEAFE" }]}>
                              <Ionicons name="document-text-outline" size={42} color="#2563EB" />
                            </View>
                          </View>
                        </View>
                        <Text style={styles.emptyCardTitle}>
                          {appointments.length === 0 ? "No Medical Records Found" : "No Matching Records"}
                        </Text>
                        <Text style={styles.emptyCardDesc}>
                          {appointments.length === 0
                            ? "Completed patient consultations and clinical summaries will appear here with complete visit histories and diagnosis details."
                            : "No consultation records matched your active filter or search keywords. Try adjusting your query."}
                        </Text>
                        {appointments.length > 0 && recordsSearchQuery.length > 0 && (
                          <TouchableOpacity
                            style={styles.emptyRefreshBtn}
                            onPress={() => {
                              setRecordsSearchQuery("");
                              setRecordsFilterStatus("ALL");
                            }}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.emptyRefreshBtnText}>Clear Search Filters</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  }

                  return (
                    <View style={styles.recordsCardList}>
                      {filteredRecords.map((appt) => {
                        const isCompleted = appt.appointmentStatus === "COMPLETED";
                        const isConfirmed = appt.appointmentStatus === "CONFIRMED";
                        const isCancelled = appt.appointmentStatus === "CANCELLED";
                        const isInProgress = appt.appointmentStatus === "IN_PROGRESS";

                        return (
                          <View key={appt.id} style={styles.recordItemCard}>
                            {/* Card Top Row: Appt Ref & Status Badge */}
                            <View style={styles.recordCardHeaderRow}>
                              <View style={styles.recordRefBox}>
                                <Ionicons name="finger-print" size={14} color="#0284C7" />
                                <Text style={styles.recordRefText}>
                                  {appt.appointmentNumber || `HN-${appt.id.slice(0, 7).toUpperCase()}`}
                                </Text>
                              </View>
                              <View
                                style={[
                                  styles.recordStatusBadge,
                                  isCompleted && styles.recordStatusCompleted,
                                  isConfirmed && styles.recordStatusConfirmed,
                                  isCancelled && styles.recordStatusCancelled,
                                  isInProgress && { backgroundColor: "#FFF7ED", borderColor: "#FED7AA" },
                                ]}
                              >
                                <View
                                  style={[
                                    styles.recordStatusDot,
                                    isCompleted && { backgroundColor: "#16A34A" },
                                    isConfirmed && { backgroundColor: "#2563EB" },
                                    isCancelled && { backgroundColor: "#DC2626" },
                                    isInProgress && { backgroundColor: "#F59E0B" },
                                  ]}
                                />
                                <Text
                                  style={[
                                    styles.recordStatusText,
                                    isCompleted && { color: "#15803D" },
                                    isConfirmed && { color: "#1D4ED8" },
                                    isCancelled && { color: "#B91C1C" },
                                    isInProgress && { color: "#B45309" },
                                  ]}
                                >
                                  {appt.appointmentStatus || "SCHEDULED"}
                                </Text>
                              </View>
                            </View>

                            {/* Card Body: Patient Name and Metadata */}
                            <View style={styles.recordPatientInfoRow}>
                              <View style={styles.recordAvatarBox}>
                                <Text style={styles.recordAvatarInitial}>
                                  {(appt.patientName || "P")[0].toUpperCase()}
                                </Text>
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.recordPatientName}>
                                  {appt.patientName || "Consultation Patient"}
                                </Text>
                                <View style={styles.recordDetailMetaRow}>
                                  <Ionicons name="calendar-outline" size={13} color="#64748B" />
                                  <Text style={styles.recordDetailMetaText}>
                                    {appt.appointmentDate || "Today"}
                                  </Text>
                                  {appt.appointmentTime && (
                                    <>
                                      <Text style={styles.queueDotDivider}>•</Text>
                                      <Ionicons name="time-outline" size={13} color="#64748B" />
                                      <Text style={styles.recordDetailMetaText}>{appt.appointmentTime}</Text>
                                    </>
                                  )}
                                </View>
                              </View>
                            </View>

                            {/* Extra Details Row: Mode, Reason or Diagnosis if available */}
                            <View style={styles.recordFooterRow}>
                              <View style={styles.recordConsultModeChip}>
                                <Ionicons
                                  name={appt.consultationMode === "ONLINE" ? "videocam-outline" : "business-outline"}
                                  size={13}
                                  color="#475569"
                                />
                                <Text style={styles.recordConsultModeText}>
                                  {appt.consultationMode || "In-Person Clinic"}
                                </Text>
                              </View>

                              {appt.reasonForVisit ? (
                                <Text style={styles.recordReasonText} numberOfLines={1}>
                                  Reason: {appt.reasonForVisit}
                                </Text>
                              ) : isCompleted ? (
                                <View style={styles.recordRecordAvailableChip}>
                                  <Ionicons name="checkmark-done" size={13} color="#16A34A" />
                                  <Text style={styles.recordRecordAvailableText}>Notes Recorded</Text>
                                </View>
                              ) : null}
                            </View>

                            {/* Action Buttons */}
                            {isInProgress && (
                              <TouchableOpacity
                                style={styles.recordActionBtn}
                                activeOpacity={0.85}
                                onPress={() => {
                                  // Find the matching queue item or synthesize one
                                  const queueItem =
                                    fullQueue.find(q => String(q.appointmentId) === String(appt.id)) ||
                                    queue.find(q => String(q.appointmentId) === String(appt.id)) ||
                                    ({
                                      id: appt.id,
                                      appointmentId: appt.id,
                                      patientId: appt.patientId,
                                      patientName: appt.patientName,
                                      tokenNumber: appt.tokenNumber || appt.queueNumber || "1",
                                      appointmentNumber: appt.appointmentNumber,
                                      departmentName: appt.departmentName,
                                      queueStatus: "IN_CONSULTATION",
                                    } as QueueResponse);
                                  openClinicalModal(queueItem);
                                }}
                              >
                                <LinearGradient
                                  colors={["#0284C7", "#0369A1"]}
                                  start={{ x: 0, y: 0 }}
                                  end={{ x: 1, y: 0 }}
                                  style={styles.recordActionBtnGradient}
                                >
                                  <Ionicons name="create-outline" size={15} color="#FFFFFF" />
                                  <Text style={styles.recordActionBtnText}>Write Prescription & Notes</Text>
                                  <Ionicons name="arrow-forward" size={14} color="#FFFFFF" style={{ marginLeft: 4 }} />
                                </LinearGradient>
                              </TouchableOpacity>
                            )}

                            {isCompleted && (
                              <View style={{ flexDirection: "column", gap: 8 }}>
                                <TouchableOpacity
                                  style={styles.recordViewBtn}
                                  activeOpacity={0.85}
                                  onPress={async () => {
                                    try {
                                      setViewRecordError(null);
                                      setLoadingViewRecord(true);
                                      setShowViewRecordModal(true);
                                      const [records, prescriptions] = await Promise.all([
                                        appt.patientId ? getPatientMedicalRecords(appt.patientId) : Promise.resolve([]),
                                        appt.patientId ? getPatientPrescriptions(appt.patientId) : Promise.resolve([]),
                                      ]);
                                      // Filter to records matching this appointment
                                      const matchedRecords = records.filter(r => String(r.appointmentId) === String(appt.id));
                                      const matchedRx = prescriptions.filter(rx => String(rx.appointmentId) === String(appt.id));
                                      setViewRecordData({
                                        records: matchedRecords.length > 0 ? matchedRecords : records.slice(0, 3),
                                        prescriptions: matchedRx.length > 0 ? matchedRx : prescriptions.slice(0, 3),
                                        patientName: appt.patientName || "Patient",
                                        appointmentNumber: appt.appointmentNumber || (appt.id ? appt.id.slice(0, 8) : "N/A"),
                                      });
                                    } catch (err: any) {
                                      const msg = err?.response?.data?.message || err?.message || "Failed to fetch clinical records.";
                                      setViewRecordError(msg);
                                      Toast.show({ type: "error", text1: "Error", text2: msg });
                                    } finally {
                                      setLoadingViewRecord(false);
                                    }
                                  }}
                                >
                                  <Ionicons name="document-text-outline" size={15} color="#15803D" />
                                  <Text style={styles.recordViewBtnText}>View Clinical Record</Text>
                                  <Ionicons name="chevron-forward" size={14} color="#15803D" style={{ marginLeft: 4 }} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                  style={[styles.recordViewBtn, { backgroundColor: "#F0F9FF", borderColor: "#BAE6FD" }]}
                                  activeOpacity={0.85}
                                  onPress={() => {
                                    const queueItem =
                                      fullQueue.find(q => String(q.appointmentId) === String(appt.id)) ||
                                      queue.find(q => String(q.appointmentId) === String(appt.id)) ||
                                      ({
                                        id: appt.id,
                                        appointmentId: appt.id,
                                        patientId: appt.patientId,
                                        patientName: appt.patientName,
                                        tokenNumber: appt.tokenNumber || appt.queueNumber || "1",
                                        appointmentNumber: appt.appointmentNumber,
                                        departmentName: appt.departmentName,
                                        queueStatus: "COMPLETED",
                                      } as QueueResponse);
                                    openClinicalModal(queueItem);
                                  }}
                                >
                                  <Ionicons name="create-outline" size={15} color="#0284C7" />
                                  <Text style={[styles.recordViewBtnText, { color: "#0284C7" }]}>Update Prescription & Notes</Text>
                                  <Ionicons name="pencil" size={13} color="#0284C7" style={{ marginLeft: 4 }} />
                                </TouchableOpacity>
                              </View>
                            )}

                            {isConfirmed && (
                              <View style={styles.recordPendingChip}>
                                <Ionicons name="time-outline" size={14} color="#2563EB" />
                                <Text style={styles.recordPendingChipText}>Awaiting Check-in</Text>
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  );
                })()}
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
            <Ionicons name={activeTab === "home" ? "home" : "home-outline"} size={22} color={activeTab === "home" ? "#2563EB" : "#64748B"} />
            <Text style={[styles.tabLabel, activeTab === "home" && styles.tabLabelActive]}>Home</Text>
            {activeTab === "home" && <View style={styles.tabActiveIndicator} />}
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab("appointments")} activeOpacity={0.8}>
            <Ionicons name={activeTab === "appointments" ? "calendar" : "calendar-outline"} size={22} color={activeTab === "appointments" ? "#2563EB" : "#64748B"} />
            <Text style={[styles.tabLabel, activeTab === "appointments" && styles.tabLabelActive]}>Queue</Text>
            {activeTab === "appointments" && <View style={styles.tabActiveIndicator} />}
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab("records")} activeOpacity={0.8}>
            <Ionicons name={activeTab === "records" ? "document-text" : "document-text-outline"} size={22} color={activeTab === "records" ? "#2563EB" : "#64748B"} />
            <Text style={[styles.tabLabel, activeTab === "records" && styles.tabLabelActive]}>Records</Text>
            {activeTab === "records" && <View style={styles.tabActiveIndicator} />}
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab("profile")} activeOpacity={0.8}>
            <Ionicons name={activeTab === "profile" ? "person" : "person-outline"} size={22} color={activeTab === "profile" ? "#2563EB" : "#64748B"} />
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
              <InlineAlert
                type="error"
                message={editProfileError}
                onDismiss={() => setEditProfileError(null)}
              />
              <View style={{ marginBottom: 14, padding: 12, backgroundColor: "#F8FAFC", borderRadius: 10, borderWidth: 1, borderColor: "#E2E8F0" }}>
                <Text style={{ color: "#64748B", fontSize: 12, marginBottom: 2, fontWeight: "500" }}>Hospital & Department (Established)</Text>
                <Text style={{ color: "#0F172A", fontSize: 14, fontWeight: "700" }}>
                  {profile?.hospitalName || "Current Hospital"} • {profile?.departmentName || "Current Department"}
                </Text>
              </View>
              <CustomInput
                label="Specialization *"
                placeholder="e.g. Cardiologist"
                value={editSpecialization}
                onChangeText={(val) => {
                  setEditSpecialization(val);
                  if (editSpecializationError) setEditSpecializationError(null);
                  if (editProfileError) setEditProfileError(null);
                }}
                error={editSpecializationError || undefined}
                darkTheme={false}
              />
              <CustomInput label="Qualification" placeholder="e.g. MD, MBBS" value={editQualification} onChangeText={setEditQualification} darkTheme={false} />
              <CustomInput label="Experience (Years)" placeholder="e.g. 5" value={editExperience} onChangeText={setEditExperience} keyboardType="numeric" maxLength={2} darkTheme={false} />
              <CustomInput label="Consultation Fee" placeholder="e.g. 500" value={editFee} onChangeText={setEditFee} keyboardType="numeric" darkTheme={false} />
              <CustomInput
                label="License Number *"
                placeholder="Enter Medical License"
                value={editLicense}
                onChangeText={(val) => {
                  setEditLicense(val);
                  if (editLicenseError) setEditLicenseError(null);
                  if (editProfileError) setEditProfileError(null);
                }}
                error={editLicenseError || undefined}
                maxLength={15}
                darkTheme={false}
              />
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
                <Text style={{ fontSize: 13, color: "#475569", marginTop: 2, fontWeight: "500" }}>
                  Patient: <Text style={{ color: "#0F172A", fontWeight: "700" }}>{consultQueueItem?.patientName || "Patient"}</Text> • Token <Text style={{ color: "#0284C7", fontWeight: "700" }}>#{consultQueueItem?.tokenNumber}</Text>
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowConsultModal(false)} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={22} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 12 }}>
              <InlineAlert
                type="error"
                message={clinicalModalError}
                onDismiss={() => setClinicalModalError(null)}
              />
              <InlineAlert
                type="warning"
                message={clinicalModalWarning}
                onDismiss={() => setClinicalModalWarning(null)}
              />
              <CustomInput
                label="Diagnosis *"
                placeholder="e.g. Acute Bronchitis, Hypertension"
                value={diagnosis}
                onChangeText={(val) => {
                  setDiagnosis(val);
                  if (diagnosisError) setDiagnosisError(null);
                  if (clinicalModalError) setClinicalModalError(null);
                }}
                error={diagnosisError || undefined}
                darkTheme={false}
              />
              <CustomInput
                label="Clinical Notes / Observations"
                placeholder="e.g. Patient reports cough for 3 days. BP 120/80."
                value={clinicalNotes}
                onChangeText={setClinicalNotes}
                multiline={true}
                numberOfLines={3}
                darkTheme={false}
              />
              <CustomInput
                label="Visit Summary & Treatment Plan *"
                placeholder="e.g. Prescribed antibiotics, advised rest and hydration."
                value={visitRemarks}
                onChangeText={(val) => {
                  setVisitRemarks(val);
                  if (visitRemarksError) setVisitRemarksError(null);
                  if (clinicalModalError) setClinicalModalError(null);
                }}
                error={visitRemarksError || undefined}
                multiline={true}
                numberOfLines={3}
                darkTheme={false}
              />
              
              {/* Optional Prescription Section */}
              <View style={{ marginTop: 14, marginBottom: 12, padding: 14, backgroundColor: "#F8FAFC", borderRadius: 14, borderWidth: 1, borderColor: "#E2E8F0" }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <Text style={{ color: "#0369A1", fontSize: 14, fontWeight: "800" }}>
                    💊 Prescription Details (Optional)
                  </Text>
                  <Text style={{ color: "#475569", fontSize: 12, fontWeight: "600" }}>
                    {medicines.filter((m) => m.medicineName.trim()).length} prescribed
                  </Text>
                </View>

                {medicines.map((med, idx) => {
                  return (
                    <View
                      key={med.id}
                      style={{
                        backgroundColor: "#FFFFFF",
                        borderRadius: 12,
                        padding: 14,
                        marginBottom: 12,
                        borderWidth: 1,
                        borderColor: "#CBD5E1",
                        shadowColor: "#0F172A",
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.05,
                        shadowRadius: 4,
                        elevation: 1,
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
                            style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#FEF2F2", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: "#FECACA" }}
                          >
                            <Ionicons name="trash-outline" size={13} color="#DC2626" style={{ marginRight: 4 }} />
                            <Text style={{ color: "#DC2626", fontSize: 11, fontWeight: "700" }}>Remove</Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      {/* Medicine Name */}
                      <View style={{ marginBottom: 12 }}>
                        <Text style={{ fontSize: 13, fontWeight: "700", color: "#1E293B", marginBottom: 6 }}>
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
                          <Text style={{ fontSize: 13, fontWeight: "700", color: "#1E293B", marginBottom: 6 }}>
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
                          <Text style={{ fontSize: 13, fontWeight: "700", color: "#1E293B", marginBottom: 6 }}>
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
                        <Text style={{ fontSize: 13, fontWeight: "700", color: "#1E293B", marginBottom: 6 }}>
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
                        <Text style={{ fontSize: 13, fontWeight: "700", color: "#1E293B", marginBottom: 6 }}>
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
                                  borderColor: isSelected ? "#0284C7" : "#CBD5E1",
                                  backgroundColor: isSelected ? "#0284C7" : "#F8FAFC",
                                  flexDirection: "row",
                                  alignItems: "center",
                                }}
                              >
                                {isSelected && (
                                  <Ionicons name="checkmark-sharp" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
                                )}
                                <Text style={{ fontSize: 12, fontWeight: "700", color: isSelected ? "#FFFFFF" : "#334155" }}>
                                  {t}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>

                      {/* Food Timing */}
                      <View style={{ marginBottom: 12 }}>
                        <Text style={{ fontSize: 13, fontWeight: "700", color: "#1E293B", marginBottom: 6 }}>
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
                                  borderColor: isSelected ? "#0D9488" : "#CBD5E1",
                                  backgroundColor: isSelected ? "#0D9488" : "#F8FAFC",
                                }}
                              >
                                <Text style={{ fontSize: 12, fontWeight: "700", color: isSelected ? "#FFFFFF" : "#334155" }}>
                                  {ft}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>

                      {/* Instructions */}
                      <View>
                        <Text style={{ fontSize: 13, fontWeight: "700", color: "#1E293B", marginBottom: 6 }}>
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
                    backgroundColor: "#EFF6FF",
                    borderWidth: 1.5,
                    borderColor: "#38BDF8",
                    borderStyle: "dashed",
                    borderRadius: 10,
                    paddingVertical: 10,
                    marginTop: 4,
                  }}
                >
                  <Ionicons name="add-circle-outline" size={18} color="#0284C7" style={{ marginRight: 6 }} />
                  <Text style={{ color: "#0284C7", fontSize: 13, fontWeight: "700" }}>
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

      {/* View Clinical Record Modal */}
      <Modal visible={showViewRecordModal} transparent animationType="slide" onRequestClose={() => setShowViewRecordModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { maxHeight: "85%" }]}>
            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalTitle}>Clinical Record</Text>
                <Text style={{ fontSize: 13, color: "#475569", marginTop: 2, fontWeight: "500" }}>
                  Patient: <Text style={{ color: "#0F172A", fontWeight: "700" }}>{viewRecordData?.patientName}</Text> • <Text style={{ color: "#0284C7", fontWeight: "700" }}>{viewRecordData?.appointmentNumber}</Text>
                </Text>
              </View>
              <TouchableOpacity onPress={() => { setShowViewRecordModal(false); setViewRecordData(null); }} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={22} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 8 }}>
              <InlineAlert
                type="error"
                message={viewRecordError}
                onDismiss={() => setViewRecordError(null)}
              />
              {loadingViewRecord ? (
                <LoadingIndicator
                  message="Loading Patient Medical History & Records..."
                  color="#0284C7"
                  variant="all"
                />
              ) : (
                <>
                  {/* Medical Records Section */}
                  <View style={styles.viewRecordSection}>
                    <View style={styles.viewRecordSectionHeader}>
                      <Ionicons name="medkit" size={16} color="#0284C7" />
                      <Text style={styles.viewRecordSectionTitle}>Diagnosis & Notes</Text>
                    </View>
                    {viewRecordData?.records && viewRecordData.records.length > 0 ? (
                      viewRecordData.records.map((rec, idx) => (
                        <View key={rec.id || idx} style={styles.viewRecordCard}>
                          <View style={{ marginBottom: 8 }}>
                            <Text style={styles.viewRecordLabel}>Diagnosis</Text>
                            <Text style={styles.viewRecordValue}>{rec.diagnosis || "—"}</Text>
                          </View>
                          {rec.notes ? (
                            <View style={{ marginBottom: 8 }}>
                              <Text style={styles.viewRecordLabel}>Clinical Notes</Text>
                              <Text style={styles.viewRecordValue}>{rec.notes}</Text>
                            </View>
                          ) : null}
                          <View style={{ flexDirection: "row", gap: 16 }}>
                            <View>
                              <Text style={styles.viewRecordLabel}>Doctor</Text>
                              <Text style={styles.viewRecordValueSmall}>{rec.doctorName || "—"}</Text>
                            </View>
                            <View>
                              <Text style={styles.viewRecordLabel}>Date</Text>
                              <Text style={styles.viewRecordValueSmall}>{rec.recordDate || rec.createdAt?.split("T")[0] || "—"}</Text>
                            </View>
                          </View>
                        </View>
                      ))
                    ) : (
                      <View style={styles.viewRecordEmptyBox}>
                        <Ionicons name="document-outline" size={28} color="#CBD5E1" />
                        <Text style={styles.viewRecordEmptyText}>No medical records found for this visit.</Text>
                      </View>
                    )}
                  </View>

                  {/* Prescriptions Section */}
                  <View style={[styles.viewRecordSection, { marginTop: 16 }]}>
                    <View style={styles.viewRecordSectionHeader}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={{ fontSize: 16 }}>💊</Text>
                        <Text style={styles.viewRecordSectionTitle}>Prescriptions</Text>
                      </View>
                      <TouchableOpacity
                        style={{
                          backgroundColor: "#E0F2FE",
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                        onPress={() => {
                          const rx = viewRecordData?.prescriptions?.[0];
                          const apptId = rx?.appointmentId || (viewRecordData?.records?.[0]?.appointmentId);
                          setShowViewRecordModal(false);
                          if (apptId) {
                            openClinicalModal({
                              id: apptId,
                              appointmentId: apptId,
                              patientId: rx?.patientId || viewRecordData?.records?.[0]?.patientId,
                              patientName: viewRecordData?.patientName,
                              appointmentNumber: viewRecordData?.appointmentNumber,
                              queueStatus: "COMPLETED",
                              tokenNumber: "APP",
                              queueNumber: 1,
                            } as QueueResponse);
                          }
                        }}
                      >
                        <Ionicons name="create-outline" size={14} color="#0284C7" />
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#0284C7" }}>Edit</Text>
                      </TouchableOpacity>
                    </View>
                    {viewRecordData?.prescriptions && viewRecordData.prescriptions.length > 0 ? (
                      viewRecordData.prescriptions.map((rx, rxIdx) => (
                        <View key={rx.id || rxIdx} style={styles.viewRecordCard}>
                          {rx.medicines && rx.medicines.length > 0 ? (
                            rx.medicines.map((med, medIdx) => (
                              <View key={med.id || medIdx} style={[styles.viewRxMedicineRow, medIdx > 0 && { borderTopWidth: 1, borderTopColor: "#F1F5F9", paddingTop: 10, marginTop: 10 }]}>
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                                  <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: "#EFF6FF", justifyContent: "center", alignItems: "center" }}>
                                    <Text style={{ fontSize: 10, fontWeight: "800", color: "#2563EB" }}>{medIdx + 1}</Text>
                                  </View>
                                  <Text style={{ fontSize: 14, fontWeight: "800", color: "#0F172A" }}>{med.medicineName}</Text>
                                </View>
                                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 4 }}>
                                  <View>
                                    <Text style={styles.viewRecordLabel}>Dosage</Text>
                                    <Text style={styles.viewRecordValueSmall}>{med.dosage || "—"}</Text>
                                  </View>
                                  <View>
                                    <Text style={styles.viewRecordLabel}>Frequency</Text>
                                    <Text style={styles.viewRecordValueSmall}>{med.frequency || "—"}</Text>
                                  </View>
                                  <View>
                                    <Text style={styles.viewRecordLabel}>Duration</Text>
                                    <Text style={styles.viewRecordValueSmall}>{med.duration || "—"}</Text>
                                  </View>
                                </View>
                                {med.instructions ? (
                                  <View style={{ marginTop: 6 }}>
                                    <Text style={styles.viewRecordLabel}>Instructions</Text>
                                    <Text style={styles.viewRecordValueSmall}>{med.instructions}</Text>
                                  </View>
                                ) : null}
                              </View>
                            ))
                          ) : (
                            <Text style={{ color: "#64748B", fontSize: 13 }}>No medicines listed.</Text>
                          )}
                        </View>
                      ))
                    ) : (
                      <View style={styles.viewRecordEmptyBox}>
                        <Ionicons name="flask-outline" size={28} color="#CBD5E1" />
                        <Text style={styles.viewRecordEmptyText}>No prescriptions found for this visit.</Text>
                      </View>
                    )}
                  </View>
                </>
              )}
            </ScrollView>

            <TouchableOpacity
              style={{ marginTop: 14, backgroundColor: "#F1F5F9", paddingVertical: 12, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: "#E2E8F0" }}
              onPress={() => { setShowViewRecordModal(false); setViewRecordData(null); }}
              activeOpacity={0.8}
            >
              <Text style={{ color: "#475569", fontWeight: "700", fontSize: 14 }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Doctor Blocked Alert Popup Modal */}
      <Modal
        visible={isBlockedModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsBlockedModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.75)",
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 20,
              padding: 24,
              width: "100%",
              maxWidth: 440,
              alignItems: "center",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.25,
              shadowRadius: 20,
              elevation: 10,
              borderWidth: 1,
              borderColor: "#FEE2E2",
            }}
          >
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: "#FEE2E2",
                justifyContent: "center",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <Ionicons name="ban" size={36} color="#DC2626" />
            </View>

            <Text
              style={{
                fontSize: 20,
                fontWeight: "800",
                color: "#991B1B",
                textAlign: "center",
                marginBottom: 8,
              }}
            >
              Account Blocked
            </Text>

            <Text
              style={{
                fontSize: 14,
                color: "#475569",
                textAlign: "center",
                lineHeight: 22,
                marginBottom: 20,
              }}
            >
              {blockAlertMessage ||
                "Your doctor account has been blocked or suspended by the hospital administration. You cannot accept new patient consultations or appointments until further notice."}
            </Text>

            <View
              style={{
                backgroundColor: "#FFFBEB",
                borderRadius: 12,
                padding: 12,
                width: "100%",
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                borderWidth: 1,
                borderColor: "#FDE68A",
                marginBottom: 20,
              }}
            >
              <Ionicons name="information-circle-outline" size={20} color="#D97706" />
              <Text
                style={{
                  fontSize: 12,
                  color: "#92400E",
                  flex: 1,
                  lineHeight: 18,
                  fontWeight: "600",
                }}
              >
                Patients cannot view your profile or book appointments with you while your account is blocked.
              </Text>
            </View>

            <View style={{ flexDirection: "row", gap: 12, width: "100%" }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  backgroundColor: "#F1F5F9",
                  paddingVertical: 12,
                  borderRadius: 12,
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: "#E2E8F0",
                }}
                onPress={() => setIsBlockedModalVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={{ color: "#475569", fontWeight: "700", fontSize: 14 }}>
                  Dismiss
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  flex: 1,
                  backgroundColor: "#DC2626",
                  paddingVertical: 12,
                  borderRadius: 12,
                  alignItems: "center",
                  shadowColor: "#DC2626",
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.2,
                  shadowRadius: 8,
                  elevation: 3,
                }}
                onPress={handleLogout}
                activeOpacity={0.8}
              >
                <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 14 }}>
                  Log Out
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <FloatingChatWidget bottomOffset={82} />
      <Toast />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F7FB" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F4F7FB" },
  
  navbar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "rgba(0,0,0,0.06)", shadowColor: "#0F172A", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 6, elevation: 2 },
  navLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  navLogoBadge: { width: 36, height: 36, borderRadius: 10, backgroundColor: "#EFF6FF", justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: "#DBEAFE" },
  navLogoTextBold: { fontSize: 18, fontWeight: "800", color: "#0F172A" },
  navLogoTextBlue: { fontSize: 18, fontWeight: "800", color: "#2563EB" },
  navSubtext: { fontSize: 11, color: "#64748B", fontWeight: "600", marginTop: -2 },
  navRight: { flexDirection: "row", alignItems: "center", gap: 12 },
  navIconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#F8FAFC", justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: "#E2E8F0", position: "relative" },
  navBadge: { position: "absolute", top: 6, right: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: "#EF4444", borderWidth: 1.5, borderColor: "#FFFFFF" },
  logoutBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#FEF2F2", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, borderWidth: 1, borderColor: "#FCA5A5" },
  logoutBtnText: { fontSize: 12, fontWeight: "700", color: "#DC2626" },
  
  scrollContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 60 },
  
  heroBannerCard: { borderRadius: 22, overflow: "hidden", marginBottom: 16, shadowColor: "#1E40AF", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 16, elevation: 4 },
  heroBannerGradient: { padding: 20, borderRadius: 22 },
  heroMainRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heroLeftInfo: { flex: 1, paddingRight: 14 },
  heroBadgePill: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#FFFFFF", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14, alignSelf: "flex-start", marginBottom: 8 },
  heroBadgePillText: { fontSize: 11, fontWeight: "700", color: "#2563EB" },
  greetingSubText: { fontSize: 12, color: "#BFDBFE", fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  greetingNameText: { fontSize: 22, fontWeight: "800", color: "#FFFFFF", marginVertical: 3 },
  specializationPillRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginVertical: 4 },
  specializationPill: { backgroundColor: "rgba(255, 255, 255, 0.2)", color: "#FFFFFF", fontSize: 11, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: "hidden" },
  qualificationPill: { backgroundColor: "rgba(255, 255, 255, 0.15)", color: "#E0E7FF", fontSize: 11, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: "hidden" },
  heroDescText: { fontSize: 12, color: "#DBEAFE", marginTop: 4, lineHeight: 17 },
  heroAvatarWrapper: { width: 86, height: 86, borderRadius: 43, backgroundColor: "#FFFFFF", justifyContent: "center", alignItems: "center", padding: 3, position: "relative", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 8, elevation: 4 },
  heroIllustrationImg: { width: 80, height: 80, borderRadius: 40 },
  heroEditPillBadge: { position: "absolute", bottom: 2, right: 2, backgroundColor: "#2563EB", width: 22, height: 22, borderRadius: 11, justifyContent: "center", alignItems: "center", borderWidth: 2, borderColor: "#FFFFFF" },

  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 },
  statCardBlue: { width: "48%", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "#E2E8F0", shadowColor: "#64748B", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 1 },
  statCardGreen: { width: "48%", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "#E2E8F0", shadowColor: "#64748B", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 1 },
  statCardPurple: { width: "48%", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "#E2E8F0", shadowColor: "#64748B", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 1 },
  statCardPink: { width: "48%", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "#E2E8F0", shadowColor: "#64748B", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 1 },
  statTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  statIconBox: { width: 36, height: 36, borderRadius: 18, justifyContent: "center", alignItems: "center" },
  statLabel: { fontSize: 12, color: "#64748B", fontWeight: "600" },
  statCount: { fontSize: 22, fontWeight: "800", color: "#0F172A", marginTop: 2 },

  queueBannerCard: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: "#FFFFFF", padding: 16, borderRadius: 18, borderWidth: 1, borderColor: "#E2E8F0", shadowColor: "#64748B", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2, marginBottom: 16 },
  queueBannerLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  queueIconBox: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#EFF6FF", justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: "#DBEAFE" },
  queueBannerTitle: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  queueCountBadge: { backgroundColor: "#DBEAFE", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 },
  queueCountBadgeText: { fontSize: 11, fontWeight: "700", color: "#2563EB" },
  queueBannerSub: { fontSize: 12, color: "#64748B", marginTop: 3, fontWeight: "500" },
  queueBannerRightArrow: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#F8FAFC", justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: "#E2E8F0" },

  bottomTabBar: { position: "absolute", bottom: 0, left: 0, right: 0, marginHorizontal: 16, marginBottom: "4%", borderRadius: 32, borderWidth: 1, borderColor: "rgba(226, 232, 240, 0.7)", flexDirection: "row", backgroundColor: "#FFFFFF", paddingVertical: 8, paddingHorizontal: 12, justifyContent: "space-around", shadowColor: "#0F172A", shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 10 },
  tabItem: { alignItems: "center", justifyContent: "center", paddingVertical: 4, flex: 1 },
  tabLabel: { fontSize: 11, color: "#64748B", marginTop: 2, fontWeight: "600" },
  tabLabelActive: { color: "#2563EB", fontWeight: "800" },
  tabActiveIndicator: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: "#2563EB", marginTop: 2 },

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

  // =================== PROFILE ONBOARDING (needsProfile) STYLES ===================
  profilePageWrapper: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 20,
    marginTop: 8,
  },
  profileFormCol: {
    flex: 1,
    minWidth: 320,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  profileBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F0F9FF",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#BAE6FD",
    marginBottom: 10,
  },
  profileBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#0284C7",
    letterSpacing: 0.6,
  },
  profileTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  profileSubtitle: {
    fontSize: 13,
    color: "#64748B",
    marginBottom: 18,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
    backgroundColor: "#F8FAFC",
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  stepItemActive: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  stepCircleActive: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#0284C7",
    justifyContent: "center",
    alignItems: "center",
  },
  stepNumActive: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  stepLabelActive: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0284C7",
  },
  stepLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#CBD5E1",
    marginHorizontal: 8,
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#E2E8F0",
    justifyContent: "center",
    alignItems: "center",
  },
  stepNum: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "700",
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  profileFieldGroup: {
    marginBottom: 14,
  },
  profileFieldLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  profileFieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
  },
  profileInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
  },
  profileSaveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0284C7",
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 10,
    shadowColor: "#0284C7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 3,
  },
  profileSaveBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  profileRightCol: {
    flex: 1,
    minWidth: 300,
    gap: 12,
  },
  profileIllustrationBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 6,
  },
  profileIllustrationImg: {
    width: "100%",
    height: 170,
    marginBottom: 12,
  },
  profileQuote: {
    fontSize: 13,
    color: "#475569",
    textAlign: "center",
    fontStyle: "italic",
    lineHeight: 19,
    fontWeight: "500",
  },
  profileFeatureCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  profileFeatureIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  profileFeatureTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
  profileFeatureDesc: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  profileTagline: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0284C7",
    textAlign: "center",
    marginTop: 10,
    lineHeight: 20,
  },

  // =================== QUEUE & RECORDS NEW MODERN UI STYLES ===================
  contentSection: { marginBottom: 20 },
  
  // Page Header Card
  pageHeaderCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  pageHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1, paddingRight: 10 },
  pageHeaderIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#E0F2FE",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  pageHeaderTitle: { fontSize: 18, fontWeight: "800", color: "#0F172A", letterSpacing: -0.3 },
  pageHeaderSubtitle: { fontSize: 12, color: "#64748B", marginTop: 2, fontWeight: "500", lineHeight: 17 },
  liveQueueChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  liveQueueChipText: { fontSize: 10, fontWeight: "800", color: "#2563EB", letterSpacing: 0.5 },
  pulseDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: "#0284C7" },
  refreshIconBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F0F9FF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  refreshIconBtnText: { fontSize: 12, fontWeight: "700", color: "#0284C7" },

  // Queue Quick-Pill Metrics Row
  queueStatsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  queueStatPill: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#64748B",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  queueStatPillNumber: { fontSize: 17, fontWeight: "800", color: "#0284C7" },
  queueStatPillLabel: { fontSize: 11, fontWeight: "600", color: "#64748B", marginTop: 2 },

  // Active Spotlight Boxes
  activeConsultationBox: {
    backgroundColor: "#F0F9FF",
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: "#38BDF8",
    shadowColor: "#0284C7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  activeConsultationHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  patientIndicatorRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  activePatientTitle: { fontSize: 11, fontWeight: "800", color: "#0369A1", letterSpacing: 0.8 },
  activeTokenBadge: {
    backgroundColor: "#E0F2FE",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  activeTokenBadgeText: { fontSize: 12, fontWeight: "800", color: "#0284C7" },
  activeConsultationBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#BAE6FD",
    marginBottom: 14,
  },
  activeAvatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#E0F2FE",
    justifyContent: "center",
    alignItems: "center",
  },
  activePatientNameText: { fontSize: 16, fontWeight: "800", color: "#0F172A" },
  activePatientSubDetail: { fontSize: 12, color: "#64748B", fontWeight: "500" },
  activeCompleteActionBtn: {
    backgroundColor: "#0284C7",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: "#0284C7",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  activeCompleteActionBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },

  // Called Patient Desk Box
  activeCalledBox: {
    backgroundColor: "#FFFBEB",
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: "#FCD34D",
    shadowColor: "#D97706",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  calledIndicatorRow: { flexDirection: "row", alignItems: "center" },
  calledPatientTitle: { fontSize: 11, fontWeight: "800", color: "#B45309", letterSpacing: 0.8 },
  calledActionRow: { flexDirection: "row", gap: 10 },
  calledBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 12,
  },
  startConsultBtn: { backgroundColor: "#0284C7" },
  startConsultBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  skipConsultBtn: { backgroundColor: "#F1F5F9", borderWidth: 1, borderColor: "#CBD5E1" },
  skipConsultBtnText: { color: "#475569", fontSize: 13, fontWeight: "700" },

  // Call Next Patient Banner
  callNextBannerBtn: {
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 16,
    shadowColor: "#0284C7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  callNextGradient: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  callNextIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  callNextTitle: { fontSize: 16, fontWeight: "800", color: "#FFFFFF" },
  callNextSub: { fontSize: 12, color: "#E0F2FE", marginTop: 2, fontWeight: "500" },
  callNextArrowCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },

  // Empty Card Container
  emptyCardContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginTop: 4,
  },
  emptyIllustrationBox: { marginBottom: 16 },
  emptyCircleOuter: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "#F0F9FF",
    justifyContent: "center",
    alignItems: "center",
  },
  emptyCircleInner: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#E0F2FE",
    justifyContent: "center",
    alignItems: "center",
  },
  emptyCardTitle: { fontSize: 17, fontWeight: "800", color: "#0F172A", textAlign: "center", marginBottom: 6 },
  emptyCardDesc: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  emptyActionRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10, width: "100%" },
  emptyRefreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0F9FF",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  emptyRefreshBtnText: { fontSize: 13, fontWeight: "700", color: "#0284C7" },
  emptyCallNextBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0284C7",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyCallNextBtnText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },

  // Queue List Styling
  queueCardList: { gap: 10 },
  queueListHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 4,
    marginBottom: 4,
  },
  queueListSectionTitle: { fontSize: 14, fontWeight: "800", color: "#0F172A" },
  queueListSectionMeta: { fontSize: 12, color: "#64748B", fontWeight: "600" },

  queuePatientCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#64748B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    gap: 12,
  },
  queuePatientCardActive: {
    borderColor: "#38BDF8",
    backgroundColor: "#F0F9FF",
  },
  queuePatientCardCalled: {
    borderColor: "#FCD34D",
    backgroundColor: "#FFFBEB",
  },
  queueCardLeft: { alignItems: "center" },
  queueTokenBadge: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  queueTokenNumber: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  queueTokenLabel: { fontSize: 8, fontWeight: "800", color: "#64748B", letterSpacing: 0.5, marginTop: 1 },

  queueCardMiddle: { flex: 1, minWidth: 0 },
  queuePatientNameText: { fontSize: 15, fontWeight: "700", color: "#0F172A" },
  inConsultBadge: {
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  inConsultBadgeText: { fontSize: 9, fontWeight: "800", color: "#1D4ED8" },
  queuePatientMetaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  queuePatientMetaText: { fontSize: 11, color: "#64748B", fontWeight: "500" },
  queueDotDivider: { color: "#CBD5E1", fontSize: 12, marginHorizontal: 2 },

  queueCardRight: { alignItems: "flex-end", gap: 6 },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusPillWaiting: { backgroundColor: "#F0F9FF", borderColor: "#BAE6FD" },
  statusPillCalled: { backgroundColor: "#FEF3C7", borderColor: "#FCD34D" },
  statusPillConsult: { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" },
  statusPillSkipped: { backgroundColor: "#FEF2F2", borderColor: "#FECACA" },
  statusPillText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.3 },

  queueRowActionBtns: { flexDirection: "row", gap: 6 },
  cardSkipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardSkipBtnText: { fontSize: 11, fontWeight: "600", color: "#64748B" },
  cardRecallBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#F0F9FF",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  cardRecallBtnText: { fontSize: 11, fontWeight: "700", color: "#0284C7" },

  // =================== RECORDS TAB STYLING ===================
  recordsSearchContainer: { marginBottom: 16 },
  recordsSearchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "android" ? 4 : 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#64748B",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
    marginBottom: 10,
  },
  recordsSearchInput: { flex: 1, fontSize: 13, color: "#0F172A", paddingVertical: 4 },
  filterChipScroll: { gap: 8, paddingVertical: 2 },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  filterChipSelected: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },
  filterChipText: { fontSize: 12, fontWeight: "600", color: "#64748B" },
  filterChipTextSelected: { color: "#FFFFFF", fontWeight: "700" },
  filterChipCount: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  filterChipCountSelected: {
    backgroundColor: "rgba(255, 255, 255, 0.25)",
  },
  filterChipCountText: { fontSize: 10, fontWeight: "800", color: "#475569" },
  filterChipCountTextSelected: { color: "#FFFFFF" },

  recordsCardList: { gap: 12 },
  recordItemCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#64748B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  recordCardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  recordRefBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F0F9FF",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  recordRefText: { fontSize: 11, fontWeight: "700", color: "#0284C7" },
  recordStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  recordStatusCompleted: { backgroundColor: "#F0FDF4", borderColor: "#BBF7D0" },
  recordStatusConfirmed: { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" },
  recordStatusCancelled: { backgroundColor: "#FEF2F2", borderColor: "#FECACA" },
  recordStatusDot: { width: 6, height: 6, borderRadius: 3 },
  recordStatusText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.3 },

  recordPatientInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  recordAvatarBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#DBEAFE",
  },
  recordAvatarInitial: { fontSize: 16, fontWeight: "800", color: "#2563EB" },
  recordPatientName: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  recordDetailMetaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  recordDetailMetaText: { fontSize: 12, color: "#64748B", fontWeight: "500" },

  recordFooterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F8FAFC",
  },
  recordConsultModeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  recordConsultModeText: { fontSize: 11, color: "#475569", fontWeight: "600" },
  recordReasonText: { fontSize: 11, color: "#64748B", flex: 1, textAlign: "right", marginLeft: 8 },
  recordRecordAvailableChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F0FDF4",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  recordRecordAvailableText: { fontSize: 11, fontWeight: "700", color: "#15803D" },

  // Footer Banner
  footerContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 20,
    marginTop: 10,
  },
  footerText: { fontSize: 12, color: "#94A3B8", fontWeight: "600", letterSpacing: 0.5 },

  // Common Modal Overlay Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.65)",
    justifyContent: "center",
    padding: 16,
  },
  modalBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: "#0F172A" },
  modalCloseBtn: { padding: 4 },
  modalBtnRow: { flexDirection: "row", gap: 12, marginTop: 12 },
  modalCancelBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCancelText: { color: "#475569", fontWeight: "700", fontSize: 13 },

  // Record Card Action Buttons
  recordActionBtn: {
    marginTop: 12,
    borderRadius: 10,
    overflow: "hidden" as const,
  },
  recordActionBtnGradient: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    gap: 6,
  },
  recordActionBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700" as const,
  },
  recordViewBtn: {
    marginTop: 12,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    gap: 6,
  },
  recordViewBtnText: {
    color: "#15803D",
    fontSize: 13,
    fontWeight: "700" as const,
  },
  recordPendingChip: {
    marginTop: 12,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    gap: 6,
  },
  recordPendingChipText: {
    color: "#2563EB",
    fontSize: 12,
    fontWeight: "700" as const,
  },

  // View Record Modal
  viewRecordSection: {
    marginBottom: 4,
  },
  viewRecordSectionHeader: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 8,
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  viewRecordSectionTitle: {
    fontSize: 15,
    fontWeight: "800" as const,
    color: "#0F172A",
  },
  viewRecordCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  viewRecordLabel: {
    fontSize: 11,
    fontWeight: "700" as const,
    color: "#64748B",
    textTransform: "uppercase" as const,
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  viewRecordValue: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#0F172A",
    lineHeight: 20,
  },
  viewRecordValueSmall: {
    fontSize: 13,
    fontWeight: "600" as const,
    color: "#1E293B",
  },
  viewRecordEmptyBox: {
    alignItems: "center" as const,
    paddingVertical: 20,
    gap: 8,
  },
  viewRecordEmptyText: {
    fontSize: 13,
    color: "#94A3B8",
    fontWeight: "600" as const,
  },
  viewRxMedicineRow: {
  },
});

