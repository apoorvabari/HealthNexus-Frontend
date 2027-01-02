import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { getUserSession, getAuthToken } from "../../src/storage/AuthStorage";
import { Client } from "@stomp/stompjs";
import { API_BASE_URL } from "../../src/services/api";
import {
  getDoctorByAccountId,
  DoctorResponse,
  DoctorAffiliationResponse,
  getMyAffiliations,
  createDoctorProfile,
  updateDoctorProfile,
} from "../../src/services/DoctorService";
import { DepartmentResponse } from "../../src/services/DepartmentService";
import {
  getAppointmentsByDoctor,
  AppointmentResponse,
} from "../../src/services/AppointmentService";
import {
  getTodayQueueByDoctor,
  callNextPatient,
  startConsultation,
  completeConsultation,
  skipQueuePatient,
  QueueResponse,
} from "../../src/services/QueueService";
import {
  getPatientMedicalRecords,
  createMedicalRecord,
  MedicalRecordResponse,
} from "../../src/services/MedicalRecordService";
import {
  getPatientPrescriptions,
  PrescriptionResponse,
  createPrescription,
} from "../../src/services/PrescriptionService";
import {
  saveVisit,
  getConsultationByAppointmentId,
  startConsultationTimer,
  endConsultationTimer,
} from "../../src/services/ConsultationService";
import { doctorHomeStyles as styles } from "../../src/components/doctor/doctorHomeStyles";
import DoctorHospitalSwitcher from "../../src/components/doctor/DoctorHospitalSwitcher";
import DoctorOnboardingForm from "../../src/components/doctor/DoctorOnboardingForm";
import DoctorApprovalStatusCard from "../../src/components/doctor/DoctorApprovalStatusCard";
import DoctorConsultationWorkspace from "../../src/components/doctor/DoctorConsultationWorkspace";
import DoctorQueueSection from "../../src/components/doctor/DoctorQueueSection";
import DoctorAppointmentsSection from "../../src/components/doctor/DoctorAppointmentsSection";
import DoctorEditProfileModal from "../../src/components/doctor/DoctorEditProfileModal";
import {
  VIDEO_CONSULTATION_ENABLED,
  VideoSignalMessage,
  sendVideoSignal,
  subscribeIncomingVideoCalls,
} from "../../src/services/VideoSignalingService";
import IncomingCallBanner from "../../src/components/video/IncomingCallBanner";
import VideoConsultationModal from "../../src/components/video/VideoConsultationModal";

export default function DoctorHomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isTablet = width >= 768;
  const horizontalPadding = isTablet ? 28 : isCompact ? 14 : 20;

  const [sessionUser, setSessionUser] = useState<any>(null);
  const [profile, setProfile] = useState<DoctorResponse | null>(null);

  // Maintain STOMP WebSocket connection while doctor is logged in for live online/offline presence
  useEffect(() => {
    let stompClient: Client | null = null;
    let active = true;

    const connectPresence = async () => {
      try {
        const token = await getAuthToken();
        if (!token || !active) return;
        const wsUrl = API_BASE_URL.replace(/^http/i, "ws") + "/ws-healthnexus";
        stompClient = new Client({
          brokerURL: wsUrl,
          connectHeaders: {
            Authorization: `Bearer ${token}`,
          },
          reconnectDelay: 5000,
        });
        stompClient.activate();
      } catch (err) {
        console.error("Failed to connect doctor presence socket", err);
      }
    };

    connectPresence();

    return () => {
      active = false;
      if (stompClient) {
        stompClient.deactivate();
      }
    };
  }, []);
  const [affiliations, setAffiliations] = useState<DoctorAffiliationResponse[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [queue, setQueue] = useState<QueueResponse[]>([]);
  const [appointments, setAppointments] = useState<AppointmentResponse[]>([]);
  const [activeTab, setActiveTab] = useState<"queue" | "appointments">("queue");

  // Consultation workspace
  const [consultationPatient, setConsultationPatient] =
    useState<QueueResponse | null>(null);

  const [patientMedicalRecords, setPatientMedicalRecords] = useState<
    MedicalRecordResponse[]
  >([]);

  const [patientPrescriptions, setPatientPrescriptions] = useState<
    PrescriptionResponse[]
  >([]);

  const [consultationDiagnosis, setConsultationDiagnosis] = useState("");
  const [consultationNotes, setConsultationNotes] = useState("");

  const [savingMedicalRecord, setSavingMedicalRecord] = useState(false);
  const [medicalRecordId, setMedicalRecordId] = useState<string | null>(null);
  const [medicalRecordSaved, setMedicalRecordSaved] = useState(false);

  const [prescriptionInstructions, setPrescriptionInstructions] =
    useState("");

  const [prescriptionMedicines, setPrescriptionMedicines] = useState([
    {
      medicineName: "",
      dosage: "",
      frequency: "",
      duration: "",
      instructions: "",
    },
  ]);

  const [savingPrescription, setSavingPrescription] = useState(false);
  const [prescriptionSaved, setPrescriptionSaved] = useState(false);
  const [prescriptionId, setPrescriptionId] = useState<string | null>(null);

  const [visitSummary, setVisitSummary] = useState("");
  const [savingVisit, setSavingVisit] = useState(false);
  const [visitSaved, setVisitSaved] = useState(false);
  const [consultationId, setConsultationId] = useState<string | null>(null);

  const [loadingPatientData, setLoadingPatientData] = useState(false);
  const [patientDataError, setPatientDataError] = useState("");

  const [needsProfile, setNeedsProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState("");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [openDropdown, setOpenDropdown] = useState<
    "department" | "editDepartment" | null
  >(null);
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
  const [editHospitalId, setEditHospitalId] = useState("");
  const [editDepartmentId, setEditDepartmentId] = useState("");
  const [editDepartments, setEditDepartments] = useState<DepartmentResponse[]>(
    [],
  );
  const [savingEdit, setSavingEdit] = useState(false);
  const [incomingCall, setIncomingCall] = useState<VideoSignalMessage | null>(null);
  const [acceptedCall, setAcceptedCall] = useState<{
    appointmentId: string;
    callSessionId?: string;
    participantName: string;
  } | null>(null);

  useEffect(() => {
    const uid = sessionUser?.id;
    if (!VIDEO_CONSULTATION_ENABLED || !uid) return;
    let sub: { unsubscribe: () => void } | null = null;
    let active = true;

    subscribeIncomingVideoCalls(uid, (signal) => {
      if (!active || signal.type !== "CALL_INVITE") return;
      if (signal.senderUserId === uid) return;
      if (acceptedCall) {
        sendVideoSignal(signal.appointmentId, {
          callSessionId: signal.callSessionId,
          type: "CALL_BUSY",
        }).catch(() => {});
        return;
      }
      setIncomingCall(signal);
    })
      .then((s) => {
        if (active) sub = s;
        else s.unsubscribe();
      })
      .catch(() => {});

    return () => {
      active = false;
      sub?.unsubscribe();
    };
  }, [sessionUser?.id, acceptedCall]);

  const handleLogout = () => {
    router.push("/logout?role=doctor");
  };

  const loadData = async (showLoadingIndicator = true) => {
    try {
      if (showLoadingIndicator) setLoading(true);
      const session = await getUserSession();
      if (!session || (session.role || "").toUpperCase() !== "DOCTOR") {
        router.replace("/select-portal");
        return;
      }
      setSessionUser(session);

      if (session?.id) {
        try {
          const foundProfile = await getDoctorByAccountId(session.id);
          setProfile(foundProfile);
          const isProfileIncomplete =
            foundProfile.profileCompleted === false ||
            foundProfile.onboardingStatus === "PROFILE_INCOMPLETE";

          if (isProfileIncomplete) {
            setNeedsProfile(true);
            setQueue([]);
            setAppointments([]);
            const assignedHospId = foundProfile.hospitalId || "";
            setSelectedHospitalId(assignedHospId);

            // Prefill any draft professional details already saved
            if (foundProfile.specialization) {
              setSpecialization(foundProfile.specialization);
            }
            if (foundProfile.qualification) {
              setQualification(foundProfile.qualification);
            }
            if (
              foundProfile.experience !== undefined &&
              foundProfile.experience !== null
            ) {
              setExperience(String(foundProfile.experience));
            }
            if (
              foundProfile.consultationFee !== undefined &&
              foundProfile.consultationFee !== null
            ) {
              setConsultationFee(String(foundProfile.consultationFee));
            }
            if (foundProfile.licenseNumber) {
              setLicenseNumber(foundProfile.licenseNumber);
            }

            const allotted = (foundProfile.assignedDepartments || [])
              .filter(
                (d) => !assignedHospId || !d.hospitalId || d.hospitalId === assignedHospId,
              )
              .map((d) => ({
                id: d.id,
                departmentName: d.departmentName,
                hospitalId: d.hospitalId || assignedHospId,
              })) as DepartmentResponse[];

            setDepartments(allotted);
            if (
              foundProfile.departmentId &&
              allotted.some((d) => d.id === foundProfile.departmentId)
            ) {
              setSelectedDepartmentId(foundProfile.departmentId);
            } else if (allotted.length > 0) {
              setSelectedDepartmentId(allotted[0].id);
            } else {
              setSelectedDepartmentId("");
            }
          } else {
            setNeedsProfile(false);
            if (
              foundProfile.verificationStatus === "APPROVED" &&
              foundProfile.status === "ACTIVE"
            ) {
              try {
                const myAffiliations = await getMyAffiliations();
                setAffiliations(myAffiliations || []);
              } catch {
                setAffiliations([]);
              }
              const doctorQueue = await getTodayQueueByDoctor(foundProfile.id);
              setQueue(doctorQueue);
              try {
                const appts = await getAppointmentsByDoctor(foundProfile.id);
                setAppointments(appts);
              } catch {
                setAppointments([]);
              }
            } else {
              setAffiliations([]);
              setQueue([]);
              setAppointments([]);
            }
          }
        } catch (err: any) {
          if (err?.response?.status === 404) {
            setProfile(null);
            setNeedsProfile(true);
            setQueue([]);
            setAppointments([]);
            setSelectedHospitalId("");
            setDepartments([]);
            setSelectedDepartmentId("");
          } else {
            throw err;
          }
        }
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error loading dashboard",
        text2: err?.message || "Failed to fetch data",
      });
    } finally {
      if (showLoadingIndicator) setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData(false);
    setRefreshing(false);
  };

  const getWaitingCount = () =>
    queue.filter((q) => q.queueStatus === "WAITING").length;
  const getInConsultationCount = () =>
    Math.max(
      appointments.filter((a) => a.appointmentStatus === "IN_PROGRESS").length,
      queue.filter((q) => q.queueStatus === "IN_CONSULTATION").length,
    );
  const getCompletedCount = () =>
    Math.max(
      appointments.filter((a) => a.appointmentStatus === "COMPLETED").length,
      queue.filter((q) => q.queueStatus === "COMPLETED").length,
    );
  const activeConsultation = queue.find(
    (q) => q.queueStatus === "IN_CONSULTATION",
  );
  const calledPatient = queue.find((q) => q.queueStatus === "CALLED");

  const loadConsultationPatientData = async (consultation: QueueResponse) => {
    if (!consultation.patientId) {
      setPatientDataError("Patient ID is not available.");
      return;
    }

    try {
      setLoadingPatientData(true);
      setPatientDataError("");

      setConsultationPatient(consultation);
      setMedicalRecordId(null);
      setMedicalRecordSaved(false);
      setPrescriptionInstructions("");
      setPrescriptionMedicines([
        {
          medicineName: "",
          dosage: "",
          frequency: "",
          duration: "",
          instructions: "",
        },
      ]);
      setPrescriptionSaved(false);
      setPrescriptionId(null);
      setVisitSummary("");
      setVisitSaved(false);
      setConsultationId(null);

      if (consultation.appointmentId) {
        try {
          const details = await getConsultationByAppointmentId(
            consultation.appointmentId,
          );
          setConsultationId(details.id);
          setVisitSaved(details.visitSaved || false);
          if (details.remarks) {
            setVisitSummary(details.remarks);
          }
        } catch {
          // If consultation record not found yet, keep default state
        }
      }

      const [records, prescriptions] = await Promise.all([
        getPatientMedicalRecords(consultation.patientId),
        getPatientPrescriptions(consultation.patientId),
      ]);

      setPatientMedicalRecords(records || []);
      setPatientPrescriptions(prescriptions || []);
    } catch (err: any) {
      console.error("Failed to load patient consultation data:", err);

      setPatientDataError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to load patient history.",
      );

      setPatientMedicalRecords([]);
      setPatientPrescriptions([]);
    } finally {
      setLoadingPatientData(false);
    }
  };

  const handleSaveMedicalRecord = async () => {
    if (!activeConsultation) {
      Toast.show({
        type: "error",
        text1: "No Active Consultation",
        text2: "There is no consultation currently in progress.",
      });
      return;
    }

    if (!activeConsultation.patientId) {
      Toast.show({
        type: "error",
        text1: "Patient Missing",
        text2: "Patient information is not available.",
      });
      return;
    }

    if (!activeConsultation.appointmentId) {
      Toast.show({
        type: "error",
        text1: "Appointment Missing",
        text2: "Appointment information is not available.",
      });
      return;
    }

    if (!profile?.id) {
      Toast.show({
        type: "error",
        text1: "Doctor Profile Missing",
        text2: "Unable to identify the current doctor.",
      });
      return;
    }

    if (!consultationDiagnosis.trim()) {
      Toast.show({
        type: "error",
        text1: "Diagnosis Required",
        text2: "Please enter the diagnosis before saving.",
      });
      return;
    }

    try {
      setSavingMedicalRecord(true);

      const response = await createMedicalRecord({
        patientId: activeConsultation.patientId,
        doctorId: profile.id,
        appointmentId: activeConsultation.appointmentId,
        diagnosis: consultationDiagnosis.trim(),
        notes: consultationNotes.trim() || undefined,
        recordDate: new Date().toISOString().split("T")[0],
      });

      setMedicalRecordId(response.id);
      setMedicalRecordSaved(true);

      Toast.show({
        type: "success",
        text1: "Medical Record Saved",
        text2: "Patient medical record has been saved successfully.",
      });
    } catch (err: any) {
      console.error("Failed to save medical record:", err);

      Toast.show({
        type: "error",
        text1: "Save Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to save medical record.",
      });
    } finally {
      setSavingMedicalRecord(false);
    }
  };

  const handleAddMedicine = () => {
    setPrescriptionMedicines((current) => [
      ...current,
      {
        medicineName: "",
        dosage: "",
        frequency: "",
        duration: "",
        instructions: "",
      },
    ]);
  };

  const handleRemoveMedicine = (index: number) => {
    if (prescriptionMedicines.length === 1) {
      Toast.show({
        type: "info",
        text1: "At least one medicine is required",
      });
      return;
    }

    setPrescriptionMedicines((current) =>
      current.filter((_, medicineIndex) => medicineIndex !== index),
    );
  };

  const handleMedicineChange = (
    index: number,
    field:
      | "medicineName"
      | "dosage"
      | "frequency"
      | "duration"
      | "instructions",
    value: string,
  ) => {
    setPrescriptionMedicines((current) =>
      current.map((medicine, medicineIndex) =>
        medicineIndex === index
          ? {
              ...medicine,
              [field]: value,
            }
          : medicine,
      ),
    );
  };

  const handleSavePrescription = async () => {
    if (!activeConsultation?.appointmentId) {
      Toast.show({
        type: "error",
        text1: "Appointment missing",
        text2: "Unable to create prescription.",
      });
      return;
    }

    if (!medicalRecordId) {
      Toast.show({
        type: "error",
        text1: "Medical Record Required",
        text2: "Please save the medical record before creating a prescription.",
      });
      return;
    }

    for (const medicine of prescriptionMedicines) {
      if (
        !medicine.medicineName.trim() ||
        !medicine.dosage.trim() ||
        !medicine.frequency.trim() ||
        !medicine.duration.trim()
      ) {
        Toast.show({
          type: "error",
          text1: "Incomplete Medicine",
          text2:
            "Medicine name, dosage, frequency and duration are required.",
        });
        return;
      }
    }

    try {
      setSavingPrescription(true);

      const response = await createPrescription({
        appointmentId: activeConsultation.appointmentId,
        medicalRecordId,
        instructions: prescriptionInstructions.trim() || undefined,
        medicines: prescriptionMedicines.map((medicine) => ({
          medicineName: medicine.medicineName.trim(),
          dosage: medicine.dosage.trim(),
          frequency: medicine.frequency.trim(),
          duration: medicine.duration.trim(),
          instructions: medicine.instructions.trim() || undefined,
        })),
      });

      setPrescriptionId(response.id);
      setPrescriptionSaved(true);

      Toast.show({
        type: "success",
        text1: "Prescription Saved",
        text2: "Prescription created successfully.",
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Prescription Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to create prescription.",
      });
    } finally {
      setSavingPrescription(false);
    }
  };

  const handleSaveVisit = async () => {
    if (!activeConsultation) {
      Toast.show({
        type: "error",
        text1: "No Active Consultation",
        text2: "There is no consultation currently in progress.",
      });
      return;
    }

    if (!medicalRecordSaved) {
      Toast.show({
        type: "error",
        text1: "Medical Record Required",
        text2: "Please save the medical record before saving the visit.",
      });
      return;
    }

    if (!visitSummary.trim()) {
      Toast.show({
        type: "error",
        text1: "Visit Summary Required",
        text2: "Please enter the visit summary before saving.",
      });
      return;
    }

    let targetConsultationId = consultationId;
    if (!targetConsultationId && activeConsultation.appointmentId) {
      try {
        const details = await getConsultationByAppointmentId(
          activeConsultation.appointmentId,
        );
        targetConsultationId = details.id;
        setConsultationId(details.id);
      } catch (err) {
        console.error("Failed to retrieve consultation record:", err);
      }
    }

    if (!targetConsultationId) {
      Toast.show({
        type: "error",
        text1: "Consultation Missing",
        text2: "Unable to find active consultation record ID.",
      });
      return;
    }

    try {
      setSavingVisit(true);

      const response = await saveVisit(targetConsultationId, visitSummary.trim());

      setVisitSaved(response.visitSaved === true);

      Toast.show({
        type: "success",
        text1: "Visit Saved",
        text2: "Consultation visit details saved successfully.",
      });
    } catch (err: any) {
      console.error("Failed to save visit:", err);

      Toast.show({
        type: "error",
        text1: "Save Visit Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to save visit.",
      });
    } finally {
      setSavingVisit(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const assignedHospId = profile?.hospitalId || selectedHospitalId;
    if (
      profile?.assignedDepartments &&
      profile.assignedDepartments.length > 0
    ) {
      const allotted = profile.assignedDepartments
        .filter(
          (d) =>
            !assignedHospId || !d.hospitalId || d.hospitalId === assignedHospId,
        )
        .map((d) => ({
          id: d.id,
          departmentName: d.departmentName,
          hospitalId: d.hospitalId || assignedHospId || "",
        })) as DepartmentResponse[];
      setDepartments(allotted);
      setSelectedDepartmentId((prev) =>
        prev && allotted.some((d) => d.id === prev)
          ? prev
          : allotted.length > 0
            ? allotted[0].id
            : "",
      );
    } else {
      setDepartments([]);
      setSelectedDepartmentId("");
    }
  }, [selectedHospitalId, profile]);

  useEffect(() => {
    if (activeConsultation?.patientId) {
      loadConsultationPatientData(activeConsultation);
    } else {
      setConsultationPatient(null);
      setPatientMedicalRecords([]);
      setPatientPrescriptions([]);
      setConsultationDiagnosis("");
      setConsultationNotes("");
      setMedicalRecordId(null);
      setMedicalRecordSaved(false);
      setPrescriptionInstructions("");
      setPrescriptionMedicines([
        {
          medicineName: "",
          dosage: "",
          frequency: "",
          duration: "",
          instructions: "",
        },
      ]);
      setPrescriptionSaved(false);
      setPrescriptionId(null);
      setVisitSummary("");
      setVisitSaved(false);
      setConsultationId(null);
      setPatientDataError("");
    }
  }, [activeConsultation?.id]);

  const handleSaveProfile = async () => {
    if (savingProfile) return;
    const hasAssignment = Boolean(selectedHospitalId && departments.length > 0);
    if (
      hasAssignment &&
      (!selectedDepartmentId ||
        !departments.some((d) => d.id === selectedDepartmentId))
    ) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Please select one of the departments assigned by Admin.",
      });
      return;
    }
    const spec = specialization.trim();
    if (spec.length < 2 || spec.length > 100) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Specialization must be between 2 and 100 characters.",
      });
      return;
    }
    const qual = qualification.trim();
    if (qual.length < 2 || qual.length > 100) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Qualification must be between 2 and 100 characters.",
      });
      return;
    }
    const expNum = Number(experience);
    if (
      experience === "" ||
      !Number.isInteger(expNum) ||
      expNum < 0 ||
      expNum > 70
    ) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Experience must be a whole number between 0 and 70 years.",
      });
      return;
    }
    const feeNum = Number(consultationFee);
    if (
      consultationFee === "" ||
      isNaN(feeNum) ||
      feeNum < 0 ||
      feeNum > 100000
    ) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Consultation fee must be between 0 and 100,000.",
      });
      return;
    }
    const lic = licenseNumber.trim();
    if (!/^[A-Za-z0-9]{1,10}$/.test(lic)) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "License number must be up to 10 alphanumeric characters.",
      });
      return;
    }
    try {
      setSavingProfile(true);
      const payload: Record<string, any> = {
        accountId: sessionUser.id,
        specialization: spec,
        qualification: qual,
        experience: expNum,
        consultationFee: feeNum,
        licenseNumber: lic,
      };
      if (hasAssignment) {
        payload.hospitalId = selectedHospitalId;
        payload.departmentId = selectedDepartmentId;
      }
      const saved = await createDoctorProfile(payload);
      Toast.show({
        type: "success",
        text1: hasAssignment
          ? "Profile Submitted for Approval"
          : "Professional Details Saved",
        text2:
          saved?.message ||
          (hasAssignment
            ? "Your profile has been submitted for Admin approval."
            : "Draft saved. Refresh once Admin assigns your hospital and department."),
      });
      await loadData();
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2:
          err?.response?.data?.message || err?.message || "Failed to save.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const openEditModal = () => {
    if (!profile) return;
    setEditSpecialization(profile.specialization || "");
    setEditQualification(profile.qualification || "");
    setEditExperience(
      profile.experience !== undefined && profile.experience !== null
        ? String(profile.experience)
        : "",
    );
    setEditFee(
      profile.consultationFee !== undefined && profile.consultationFee !== null
        ? String(profile.consultationFee)
        : "",
    );
    setEditLicense(profile.licenseNumber || "");
    setEditHospitalId(profile.hospitalId || "");

    const assignedList: DepartmentResponse[] =
      profile.assignedDepartments && profile.assignedDepartments.length > 0
        ? (profile.assignedDepartments
            .filter(
              (d) =>
                !profile.hospitalId ||
                !d.hospitalId ||
                d.hospitalId === profile.hospitalId,
            )
            .map((d) => ({
              id: d.id,
              departmentName: d.departmentName,
              hospitalId: d.hospitalId || profile.hospitalId || "",
            })) as DepartmentResponse[])
        : profile.departmentId
          ? ([
              {
                id: profile.departmentId,
                departmentName: profile.departmentName || "Assigned Department",
                hospitalId: profile.hospitalId || "",
              },
            ] as DepartmentResponse[])
          : [];
    setEditDepartments(assignedList);
    setEditDepartmentId(
      profile.departmentId &&
        assignedList.some((d) => d.id === profile.departmentId)
        ? profile.departmentId
        : assignedList.length > 0
          ? assignedList[0].id
          : "",
    );
    setShowEditModal(true);
  };

  const handleEditProfile = async () => {
    if (!profile || savingEdit) return;
    if (
      editDepartments.length > 0 &&
      (!editDepartmentId ||
        !editDepartments.some((d) => d.id === editDepartmentId))
    ) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Please select one of the departments assigned by Admin.",
      });
      return;
    }
    const spec = editSpecialization.trim();
    if (spec.length < 2 || spec.length > 100) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Specialization must be between 2 and 100 characters.",
      });
      return;
    }
    const qual = editQualification.trim();
    if (qual.length < 2 || qual.length > 100) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Qualification must be between 2 and 100 characters.",
      });
      return;
    }
    const expNum =
      editExperience.trim() !== "" ? Number(editExperience) : profile.experience;
    if (
      expNum === undefined ||
      expNum === null ||
      !Number.isInteger(expNum) ||
      expNum < 0 ||
      expNum > 70
    ) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Experience must be a whole number between 0 and 70 years.",
      });
      return;
    }
    const feeNum =
      editFee.trim() !== "" ? Number(editFee) : profile.consultationFee;
    if (
      feeNum === undefined ||
      feeNum === null ||
      isNaN(feeNum) ||
      feeNum < 0 ||
      feeNum > 100000
    ) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "Consultation fee must be between 0 and 100,000.",
      });
      return;
    }
    const lic = editLicense.trim();
    if (lic.length < 3 || lic.length > 50) {
      Toast.show({
        type: "error",
        text1: "Validation",
        text2: "License number must be between 3 and 50 characters.",
      });
      return;
    }
    try {
      setSavingEdit(true);
      await updateDoctorProfile(profile.id, {
        accountId: sessionUser.id,
        hospitalId: editHospitalId || profile.hospitalId,
        departmentId: editDepartmentId || profile.departmentId,
        specialization: spec,
        qualification: qual,
        experience: expNum,
        consultationFee: feeNum,
        licenseNumber: lic,
        status: profile.status,
      });
      Toast.show({ type: "success", text1: "Profile Updated!" });
      setShowEditModal(false);
      await loadData();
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

  const handleCallNext = async () => {
    if (!profile) return;
    try {
      setLoading(true);
      const res = await callNextPatient(profile.id);
      Toast.show({
        type: "success",
        text1: "Patient Called",
        text2: `Token ${res.tokenNumber} called.`,
      });
      await loadData(false);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Unable to Call Next",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "No waiting patients.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStartConsultation = async (queueId: string) => {
    try {
      setLoading(true);

      await startConsultation(queueId);
      const qItem = queue.find((q) => q.id === queueId);
      if (qItem?.appointmentId) {
        startConsultationTimer(qItem.appointmentId).catch(() => {});
      }

      Toast.show({
        type: "success",
        text1: "Consultation Started",
      });

      await loadData(false);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: err?.response?.data?.message || err?.message || "Failed.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteConsultation = async (queueId: string) => {
    try {
      setLoading(true);
      await completeConsultation(queueId);
      const qItem = queue.find((q) => q.id === queueId);
      let timerSubtitle: string | undefined;
      if (qItem?.appointmentId) {
        try {
          const timerRes = await endConsultationTimer(qItem.appointmentId);
          if (timerRes?.result === "EARLY") {
            timerSubtitle = `Finished ${timerRes.deltaMinutes} min early`;
          } else if (timerRes?.result === "OVERRUN") {
            timerSubtitle = `Running ${timerRes.deltaMinutes} min late`;
          }
        } catch {
          // Timer may not have been started for walk-in/legacy visits
        }
      }
      Toast.show({
        type: "success",
        text1: "Consultation Completed",
        ...(timerSubtitle ? { text2: timerSubtitle } : {}),
      });
      await loadData(false);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: err?.response?.data?.message || err?.message || "Failed.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSkipPatient = async (queueId: string) => {
    try {
      setLoading(true);
      await skipQueuePatient(queueId);
      Toast.show({ type: "info", text1: "Patient Skipped" });
      await loadData(false);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: err?.response?.data?.message || err?.message || "Failed.",
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#38BDF8" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
      <LinearGradient
        colors={["#F8FAFC", "#F1F5F9", "#E2E8F0"]}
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
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#38BDF8"
            />
          }
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTopRow}>
              <View style={styles.headerTopLeft}>
                <TouchableOpacity
                  onPress={() =>
                    router.canGoBack()
                      ? router.back()
                      : router.replace("/select-portal")
                  }
                  style={styles.iconBtn}
                >
                  <Ionicons name="arrow-back" size={20} color="#64748B" />
                </TouchableOpacity>
                <Text
                  style={styles.portalBadge}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  DOCTOR CONSOLE
                </Text>
              </View>
              <View style={styles.headerActions}>
                {profile && profile.profileCompleted !== false && (
                  <TouchableOpacity
                    style={styles.profileIconBtn}
                    onPress={openEditModal}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="person-outline" size={18} color="#0284C7" />
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={onRefresh} style={styles.iconBtn}>
                  <Ionicons name="refresh" size={20} color="#64748B" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.logoutBtn}
                  onPress={handleLogout}
                  activeOpacity={0.8}
                >
                  <Ionicons name="log-out-outline" size={18} color="#EF4444" />
                </TouchableOpacity>
              </View>
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.welcomeTitle}>
                {profile ? `Dr. ${profile.accountName}` : "Doctor Workspace"}
              </Text>
              <Text style={styles.userEmail}>{sessionUser?.email || ""}</Text>
              {profile && profile.profileCompleted !== false && (
                <View style={styles.profileMeta}>
                  <Text style={styles.metaText}>
                    {profile.specialization || "General"}
                  </Text>
                  <Text style={styles.metaText}>
                    {profile.departmentName || "Dept"}
                  </Text>
                  <Text style={styles.metaText}>
                    Lic: {profile.licenseNumber || "N/A"}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {needsProfile ? (
            <DoctorOnboardingForm
              profile={profile}
              departments={departments}
              selectedHospitalId={selectedHospitalId}
              selectedDepartmentId={selectedDepartmentId}
              setSelectedDepartmentId={setSelectedDepartmentId}
              openDropdown={openDropdown}
              setOpenDropdown={setOpenDropdown}
              specialization={specialization}
              setSpecialization={setSpecialization}
              qualification={qualification}
              setQualification={setQualification}
              experience={experience}
              setExperience={setExperience}
              consultationFee={consultationFee}
              setConsultationFee={setConsultationFee}
              licenseNumber={licenseNumber}
              setLicenseNumber={setLicenseNumber}
              savingProfile={savingProfile}
              onSaveProfile={handleSaveProfile}
              onRefresh={onRefresh}
            />
          ) : profile &&
            (profile.verificationStatus !== "APPROVED" ||
              profile.status !== "ACTIVE") ? (
            <DoctorApprovalStatusCard
              profile={profile}
              onRefresh={onRefresh}
              onOpenEditModal={openEditModal}
            />
          ) : (
            <>
              <DoctorHospitalSwitcher
                affiliations={affiliations}
                activeHospitalId={
                  sessionUser?.activeHospitalId || profile?.hospitalId
                }
                onSwitched={() => loadData(false)}
              />

              {/* Stats */}
              <View
                style={[
                  styles.summaryCard,
                  isCompact && { flexWrap: "wrap", rowGap: 12 },
                ]}
              >
                <View style={styles.statBox}>
                  <Text style={styles.statNum}>{getWaitingCount()}</Text>
                  <Text style={styles.statLabel}>Waiting</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statBox}>
                  <Text style={styles.statNum}>{getInConsultationCount()}</Text>
                  <Text style={styles.statLabel}>In Progress</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statBox}>
                  <Text style={styles.statNum}>{getCompletedCount()}</Text>
                  <Text style={styles.statLabel}>Completed</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statBox}>
                  <Text style={styles.statNum}>{appointments.length}</Text>
                  <Text style={styles.statLabel}>Total Appts</Text>
                </View>
              </View>

              {/* Tabs */}
              <View style={styles.tabRow}>
                <TouchableOpacity
                  style={[
                    styles.tab,
                    activeTab === "queue" && styles.activeTab,
                  ]}
                  onPress={() => setActiveTab("queue")}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.tabText,
                      activeTab === "queue" && styles.activeTabText,
                    ]}
                  >
                    Today's Queue
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.tab,
                    activeTab === "appointments" && styles.activeTab,
                  ]}
                  onPress={() => setActiveTab("appointments")}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.tabText,
                      activeTab === "appointments" && styles.activeTabText,
                    ]}
                  >
                    Appointments
                  </Text>
                </TouchableOpacity>
              </View>

              {activeTab === "queue" ? (
                <DoctorQueueSection
                  queue={queue}
                  calledPatient={calledPatient}
                  hasActiveConsultation={Boolean(activeConsultation)}
                  onCallNext={handleCallNext}
                  onStartConsultation={handleStartConsultation}
                  onSkipPatient={handleSkipPatient}
                  onRefresh={onRefresh}
                  renderActiveConsultation={() =>
                    activeConsultation ? (
                      <DoctorConsultationWorkspace
                        activeConsultation={activeConsultation}
                        currentUserId={sessionUser?.id || ""}
                        loadingPatientData={loadingPatientData}
                        patientDataError={patientDataError}
                        onRetryPatientData={loadConsultationPatientData}
                        patientMedicalRecords={patientMedicalRecords}
                        patientPrescriptions={patientPrescriptions}
                        consultationDiagnosis={consultationDiagnosis}
                        setConsultationDiagnosis={setConsultationDiagnosis}
                        consultationNotes={consultationNotes}
                        setConsultationNotes={setConsultationNotes}
                        savingMedicalRecord={savingMedicalRecord}
                        medicalRecordSaved={medicalRecordSaved}
                        medicalRecordId={medicalRecordId}
                        onSaveMedicalRecord={handleSaveMedicalRecord}
                        prescriptionMedicines={prescriptionMedicines}
                        onAddMedicine={handleAddMedicine}
                        onRemoveMedicine={handleRemoveMedicine}
                        onMedicineChange={handleMedicineChange}
                        prescriptionInstructions={prescriptionInstructions}
                        setPrescriptionInstructions={setPrescriptionInstructions}
                        savingPrescription={savingPrescription}
                        prescriptionSaved={prescriptionSaved}
                        prescriptionId={prescriptionId}
                        onSavePrescription={handleSavePrescription}
                        visitSummary={visitSummary}
                        setVisitSummary={setVisitSummary}
                        savingVisit={savingVisit}
                        visitSaved={visitSaved}
                        onSaveVisit={handleSaveVisit}
                        onCompleteConsultation={handleCompleteConsultation}
                      />
                    ) : null
                  }
                />
              ) : (
                <DoctorAppointmentsSection
                  appointments={appointments}
                  currentUserId={sessionUser?.id || ""}
                />
              )}
            </>
          )}
        </ScrollView>
      </LinearGradient>

      <DoctorEditProfileModal
        visible={showEditModal}
        onClose={() => setShowEditModal(false)}
        profile={profile}
        editDepartments={editDepartments}
        editDepartmentId={editDepartmentId}
        setEditDepartmentId={setEditDepartmentId}
        openDropdown={openDropdown}
        setOpenDropdown={setOpenDropdown}
        editSpecialization={editSpecialization}
        setEditSpecialization={setEditSpecialization}
        editQualification={editQualification}
        setEditQualification={setEditQualification}
        editExperience={editExperience}
        setEditExperience={setEditExperience}
        editFee={editFee}
        setEditFee={setEditFee}
        editLicense={editLicense}
        setEditLicense={setEditLicense}
        savingEdit={savingEdit}
        onSaveEdit={handleEditProfile}
      />

      {VIDEO_CONSULTATION_ENABLED && incomingCall ? (
        <IncomingCallBanner
          visible={Boolean(incomingCall)}
          callerName={incomingCall.senderName || "Patient"}
          callerRole="PATIENT"
          onAccept={() => {
            setAcceptedCall({
              appointmentId: incomingCall.appointmentId,
              callSessionId: incomingCall.callSessionId,
              participantName: incomingCall.senderName || "Patient",
            });
            setIncomingCall(null);
          }}
          onDecline={() => {
            sendVideoSignal(incomingCall.appointmentId, {
              callSessionId: incomingCall.callSessionId,
              type: "CALL_DECLINE",
            }).catch(() => {});
            setIncomingCall(null);
          }}
        />
      ) : null}

      {VIDEO_CONSULTATION_ENABLED && acceptedCall ? (
        <VideoConsultationModal
          visible={Boolean(acceptedCall)}
          appointmentId={acceptedCall.appointmentId}
          currentUserId={sessionUser?.id || ""}
          role="DOCTOR"
          participantName={acceptedCall.participantName}
          callSessionId={acceptedCall.callSessionId}
          isCallee={true}
          onClose={() => setAcceptedCall(null)}
        />
      ) : null}
    </SafeAreaView>
  );
}
