import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

import PrimaryButton from "../../src/components/buttons/PrimaryButton";
import CustomDatePicker from "../../src/components/inputs/CustomDatePicker";
import CustomTimePicker from "../../src/components/inputs/CustomTimePicker";
import CustomInput from "../../src/components/inputs/CustomInput";
import CustomSelect from "../../src/components/inputs/CustomSelect";
import ImageCropperModal from "../../src/components/modals/ImageCropperModal";
import AppointmentConsentModal from "../../src/components/patient/AppointmentConsentModal";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";
import { NotificationBell } from "../../src/components/ui/NotificationBell";
import FloatingChatWidget from "../../src/components/ui/FloatingChatWidget";

import {
  AppointmentResponse,
  createAppointment,
  deleteAppointment,
  getAppointmentsByPatient,
  getAvailableSlots,
} from "../../src/services/AppointmentService";
import {
  ConsentResponse,
  ConsentType,
  getConsentByType,
  getMyConsents,
  revokeConsent,
  updateConsent,
} from "../../src/services/ConsentService";
import { DepartmentResponse, getDepartmentsByHospital } from "../../src/services/DepartmentService";
import { DoctorResponse, PageResponse, getAllDoctors, getDoctorById, searchDoctorsForPatient } from "../../src/services/DoctorService";
import { HospitalResponse, getPublicHospitals } from "../../src/services/HospitalService";
import { PatientResponse, createPatientProfile, getMyPatientProfile, updatePatientProfile } from "../../src/services/PatientService";
import { getSelectedHospitalId, getUserSession, setSelectedHospitalId as saveSelectedHospital } from "../../src/storage/AuthStorage";
import { InlineAlert } from "../../src/components/ui/InlineAlert";

export default function PatientHomeScreen() {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [sessionUser, setSessionUser] = useState<any>(null);
  const [profile, setProfile] = useState<PatientResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<AppointmentResponse[]>([]);
  const [activeTab, setActiveTab] = useState("home");

  const [needsProfile, setNeedsProfile] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [hospitals, setHospitals] = useState<HospitalResponse[]>([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState("");
  const [patientCode, setPatientCode] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [gender, setGender] = useState("MALE");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [relationship, setRelationship] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");

  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingHospitalId, setBookingHospitalId] = useState("");
  const [bookingDoctorId, setBookingDoctorId] = useState("");
  const [bookingDate, setBookingDate] = useState("");
  const [bookingTime, setBookingTime] = useState("");
  const [bookingReason, setBookingReason] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [bookingModalError, setBookingModalError] = useState<string | null>(null);
  const [bookingDoctorError, setBookingDoctorError] = useState<string | null>(null);
  const [bookingDateError, setBookingDateError] = useState<string | null>(null);
  const [bookingTimeError, setBookingTimeError] = useState<string | null>(null);

  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [showConsentModal, setShowConsentModal] = useState(false);
  const [pendingAppointmentAfterConsent, setPendingAppointmentAfterConsent] = useState(false);

  const fetchModalDoctors = async (explicitHospitalId?: string) => {
    try {
      setLoadingDoctors(true);
      // If explicitHospitalId is provided (even empty string when user wants to clear or choose all),
      // respect it. Otherwise fallback to current bookingHospitalId.
      const activeHospitalId = explicitHospitalId !== undefined ? explicitHospitalId : bookingHospitalId;

      const isValidUuid =
        Boolean(activeHospitalId) &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          String(activeHospitalId).trim()
        );

      const targetHospId = isValidUuid ? String(activeHospitalId).trim() : undefined;

      let docList: PageResponse<DoctorResponse> | null = null;
      try {
        docList = await searchDoctorsForPatient({
          hospitalId: targetHospId,
          page: 0,
          size: 50,
        });
      } catch (err) {
        console.warn("Primary doctor search failed, attempting fallback:", err);
      }

      if (docList && docList.content && docList.content.length > 0) {
        setDoctors(docList.content);
        return;
      }

      try {
        const fallbackDocs = await searchDoctorsForPatient({ page: 0, size: 50 });
        if (fallbackDocs && fallbackDocs.content && fallbackDocs.content.length > 0) {
          const matchingDocs = targetHospId
            ? fallbackDocs.content.filter(d => !d.hospitalId || String(d.hospitalId) === String(targetHospId))
            : fallbackDocs.content;
          setDoctors(matchingDocs.length > 0 ? matchingDocs : fallbackDocs.content);
          return;
        }
      } catch (err) {
        console.warn("Fallback doctor search without hospitalId failed:", err);
      }

      const allDocs = await getAllDoctors("", 0, 50);
      const filteredAll = targetHospId && allDocs.content
        ? allDocs.content.filter(d => !d.hospitalId || String(d.hospitalId) === String(targetHospId))
        : allDocs.content;
      setDoctors(filteredAll || allDocs.content || []);
    } catch (err: any) {
      console.error("Failed to load doctors:", err);
      Toast.show({
        type: "error",
        text1: "Error loading doctors",
        text2: err?.response?.data?.message || err?.message || "Failed to fetch doctors list.",
      });
    } finally {
      setLoadingDoctors(false);
    }
  };

  const { doctorId: paramDoctorId, appointmentType: paramAppointmentType } = useLocalSearchParams<{
    doctorId?: string;
    appointmentType?: string;
  }>();

  const [bookingDepartmentId, setBookingDepartmentId] = useState("");
  const [modalDepartments, setModalDepartments] = useState<DepartmentResponse[]>([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);

  const fetchModalDepartments = async (targetHospId?: string) => {
    const hospId = targetHospId !== undefined ? targetHospId : bookingHospitalId;
    if (!hospId) {
      setModalDepartments([]);
      return;
    }
    try {
      setLoadingDepartments(true);
      const depts = await getDepartmentsByHospital(hospId);
      setModalDepartments(depts || []);
    } catch (err) {
      console.warn("Failed to load departments for hospital:", err);
      setModalDepartments([]);
    } finally {
      setLoadingDepartments(false);
    }
  };

  useEffect(() => {
    if (paramDoctorId) {
      setBookingDoctorId(String(paramDoctorId));
      setShowBookingModal(true);
      void getDoctorById(String(paramDoctorId)).then((doc) => {
        if (doc?.hospitalId) {
          setBookingHospitalId(String(doc.hospitalId));
          void fetchModalDepartments(String(doc.hospitalId));
          void fetchModalDoctors(String(doc.hospitalId));
        }
        if (doc?.departmentId) {
          setBookingDepartmentId(String(doc.departmentId));
        }
      }).catch(() => {});
    }
  }, [paramDoctorId]);

  useEffect(() => {
    if (showBookingModal) {
      // Default to existing selection, or profile's hospital if not yet chosen
      const defaultHosp = bookingHospitalId || profile?.hospitalId || "";
      if (defaultHosp && !bookingHospitalId) {
        setBookingHospitalId(defaultHosp);
      }
      void fetchModalDoctors(defaultHosp || undefined);
      void fetchModalDepartments(defaultHosp || undefined);

      if (hospitals.length === 0) {
        getPublicHospitals().then(pubList => {
          if (pubList) setHospitals(pubList as HospitalResponse[]);
        }).catch(() => {});
      }
    }
  }, [showBookingModal]);

  // Profile Image Picker & Cropping State
  const [profileImageUri, setProfileImageUri] = useState<string | null>(null);
  const [tempImageUri, setTempImageUri] = useState<string | null>(null);
  const [showImageCropModal, setShowImageCropModal] = useState(false);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropPanX, setCropPanX] = useState(0);
  const [cropPanY, setCropPanY] = useState(0);

  // Saved Crop Adjustments
  const [savedCropZoom, setSavedCropZoom] = useState(1);
  const [savedCropPanX, setSavedCropPanX] = useState(0);
  const [savedCropPanY, setSavedCropPanY] = useState(0);

  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const handleSelectProfileImage = () => {
    setCropPanX(savedCropPanX);
    setCropPanY(savedCropPanY);
    setCropZoom(savedCropZoom);

    if (Platform.OS === "web") {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.onchange = (e: any) => {
        const file = e.target?.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event: any) => {
            setTempImageUri(event.target.result);
            setShowImageCropModal(true);
          };
          reader.readAsDataURL(file);
        }
      };
      input.click();
    } else {
      const sampleAvatars = [
        "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
      ];
      const picked = sampleAvatars[Math.floor(Math.random() * sampleAvatars.length)];
      setTempImageUri(picked);
      setShowImageCropModal(true);
    }
  };

  const handleSaveCroppedImage = () => {
    if (tempImageUri) {
      setProfileImageUri(tempImageUri);
      setSavedCropZoom(cropZoom);
      setSavedCropPanX(cropPanX);
      setSavedCropPanY(cropPanY);
      Toast.show({ type: "success", text1: "Profile Picture Updated" });
    }
    setShowImageCropModal(false);
  };

  // Staggered Entrance Animations
  const [heroFade] = useState(() => new Animated.Value(1));
  const [heroSlide] = useState(() => new Animated.Value(-20));
  const [statsFade] = useState(() => new Animated.Value(1));
  const [statsSlide] = useState(() => new Animated.Value(20));
  const [cardsFade] = useState(() => new Animated.Value(1));
  const [cardsSlide] = useState(() => new Animated.Value(30));

  useEffect(() => {
    Animated.stagger(150, [
      Animated.parallel([
        Animated.timing(heroFade, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(heroSlide, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(statsFade, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(statsSlide, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(cardsFade, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(cardsSlide, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]),
    ]).start();
  }, [heroFade, heroSlide, statsFade, statsSlide, cardsFade, cardsSlide]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [])
  );

  const [consents, setConsents] = useState<ConsentResponse[]>([]);
  const [loadingConsents, setLoadingConsents] = useState(false);
  const [revokingType, setRevokingType] = useState<ConsentType | null>(null);

  const loadConsents = async () => {
    try {
      setLoadingConsents(true);
      const res = await getMyConsents();
      setConsents(res);
    } catch {
      setConsents([]);
    } finally {
      setLoadingConsents(false);
    }
  };

  const isConsentGranted = (type: ConsentType) => {
    const c = consents.find((item) => item.consentType === type);
    return c?.status === "GRANTED";
  };

  const handleRevokeConsent = async (type: ConsentType) => {
    try {
      setRevokingType(type);
      await revokeConsent(type);
      Toast.show({ type: "info", text1: "Consent Revoked", text2: `${type.replace(/_/g, " ")} consent has been revoked.` });
      await loadConsents();
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Revoke Failed", text2: err?.response?.data?.message || err?.message || "Failed to revoke consent." });
    } finally {
      setRevokingType(null);
    }
  };

  const handleGrantConsent = async (type: ConsentType) => {
    try {
      setRevokingType(type);
      await updateConsent({ consentType: type, status: "GRANTED" });
      Toast.show({ type: "success", text1: "Consent Granted", text2: `${type.replace(/_/g, " ")} consent is active.` });
      await loadConsents();
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Grant Failed", text2: err?.response?.data?.message || err?.message || "Failed to grant consent." });
    } finally {
      setRevokingType(null);
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const session = await getUserSession();
      const resolvedSessionId = session?.id || session?.userId;
      if (!resolvedSessionId) {
        setLoading(false);
        return;
      }
      setSessionUser(session);

      let isProfileMissing = false;
      try {
        const foundProfile = await getMyPatientProfile();
        setProfile(foundProfile);
        setNeedsProfile(false);

        const avatar = foundProfile.profilePicture || foundProfile.avatarUri || session.profilePicture || session.avatarUri || null;
        setProfileImageUri(avatar);

        if (foundProfile.hospitalId) {
          await saveSelectedHospital(foundProfile.hospitalId);
          setSelectedHospitalId(foundProfile.hospitalId);
        }

        try {
          const patientAppts = await getAppointmentsByPatient(foundProfile.id);
          setAppointments(patientAppts || []);
        } catch {
          setAppointments([]);
        }

        try {
          await loadConsents();
        } catch {}

        try {
          const pubHospitals = await getPublicHospitals();
          setHospitals((pubHospitals || []) as HospitalResponse[]);
        } catch {
          // ignore
        }
      } catch (err: any) {
        const status = err?.response?.status;
        const msg = (err?.response?.data?.message || err?.message || "").toLowerCase();
        if (status === 404 || msg.includes("patient profile not found") || msg.includes("not found")) {
          isProfileMissing = true;
          setNeedsProfile(true);
          try {
            const pubHospitals = await getPublicHospitals();
            setHospitals((pubHospitals || []) as HospitalResponse[]);
          } catch {
            setHospitals([]);
          }
          await saveSelectedHospital(null);
          setSelectedHospitalId("");
        } else {
          console.warn("Patient profile load error:", err);
          isProfileMissing = true;
          setNeedsProfile(true);
        }
      }

      if (!isProfileMissing) {
        try {
          const activeHospitalId = await getSelectedHospitalId();
          let fetchedDocs: DoctorResponse[] = [];
          if (activeHospitalId) {
            const docList = await searchDoctorsForPatient({
              hospitalId: activeHospitalId,
              page: 0,
              size: 50,
            });
            fetchedDocs = docList.content || [];
          }
          if (fetchedDocs.length === 0) {
            const fallbackDocs = await searchDoctorsForPatient({ page: 0, size: 50 });
            fetchedDocs = fallbackDocs.content || [];
          }
          if (fetchedDocs.length === 0) {
            const allDocs = await getAllDoctors("", 0, 50);
            fetchedDocs = allDocs.content || [];
          }
          setDoctors(fetchedDocs);
        } catch (err: any) {
          setDoctors([]);
        }
      }
    } catch (err: any) {
      console.warn("Unexpected error in loadData:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    router.push("/logout?role=patient");
  };

  const handleEditProfile = () => {
    if (profile) {
      setSelectedHospitalId(profile.hospitalId || (hospitals.length > 0 ? hospitals[0].id : ""));
      setPatientCode(profile.patientCode || "");
      setBloodGroup(profile.bloodGroup || "");
      setGender(profile.gender || "MALE");
      setDateOfBirth(profile.dateOfBirth || "");
      setEmergencyContactName(profile.emergencyContactName || "");
      setEmergencyContactPhone(profile.emergencyContactPhone || "");
      setRelationship(profile.relationship || "");
      setAddress(profile.address || "");
      setCity(profile.city || "");
      setState(profile.state || "");
      setNeedsProfile(false);
      setIsEditing(true);
      setActiveTab("profile");
    }
  };

  const handleSaveProfile = async () => {
    try {
      setSavingProfile(true);
      const codeRegex = /^[A-Za-z0-9]+$/;
      const phoneRegex = /^[0-9]{10}$/;
      const postalRegex = /^[0-9]{6}$/;

      if (!selectedHospitalId) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Please select a hospital." });
        return;
      }
      if (!bloodGroup || !bloodGroup.trim()) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Please select a blood group." });
        return;
      }
      if (patientCode && patientCode.trim() && !codeRegex.test(patientCode.trim())) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Patient code must be alphanumeric." });
        return;
      }
      if (!dateOfBirth || !dateOfBirth.trim()) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Please enter your date of birth." });
        return;
      }
      if (!emergencyContactName || !emergencyContactName.trim()) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Please enter emergency contact name." });
        return;
      }
      if (!emergencyContactPhone || !emergencyContactPhone.trim()) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Please enter emergency contact phone." });
        return;
      }
      if (!relationship || !relationship.trim()) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Please enter relationship with emergency contact." });
        return;
      }
      if (!address || !address.trim()) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Please enter your address." });
        return;
      }
      if (!city || !city.trim()) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Please enter your city." });
        return;
      }
      if (!state || !state.trim()) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Please enter your state." });
        return;
      }
      if (!postalCode || !postalCode.trim()) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Please enter your postal code." });
        return;
      }

      if (!phoneRegex.test(emergencyContactPhone)) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Emergency phone must be exactly 10 digits." });
        return;
      }
      if (!postalRegex.test(postalCode)) {
        Toast.show({ type: "error", text1: "Validation Error", text2: "Postal Code must contain exactly 6 numeric digits." });
        return;
      }

      let dateFormatted = dateOfBirth.trim();
      if (dateFormatted.includes("-")) {
        const parts = dateFormatted.split("-");
        if (parts.length === 3) {
          dateFormatted = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
        }
      }

      const payload = {
        accountId: sessionUser.id,
        hospitalId: selectedHospitalId || undefined,
        ...(patientCode.trim() ? { patientCode: patientCode.trim() } : {}),
        bloodGroup,
        gender,
        dateOfBirth: dateFormatted,
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactPhone: emergencyContactPhone.trim(),
        relationship: relationship.trim(),
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        postalCode: postalCode.trim(),
      };

      if (isEditing && profile) {
        const updatedProfile = await updatePatientProfile(profile.id, payload);
        if (updatedProfile.hospitalId) {
          await saveSelectedHospital(updatedProfile.hospitalId);
          setSelectedHospitalId(updatedProfile.hospitalId);
        }
        Toast.show({ type: "success", text1: "Profile Updated!" });
      } else {
        const createdProfile = await createPatientProfile(payload);
        if (createdProfile.hospitalId) {
          await saveSelectedHospital(createdProfile.hospitalId);
          setSelectedHospitalId(createdProfile.hospitalId);
        }
        Toast.show({ type: "success", text1: "Profile Created!" });
      }
      setIsEditing(false);
      loadData();
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Error Saving Profile", text2: err?.message || "Please try again." });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelAppointment = async (apptId: string) => {
    try {
      setCancellingId(apptId);
      await deleteAppointment(apptId);
      Toast.show({ type: "success", text1: "Appointment Cancelled", text2: "Your appointment has been cancelled." });
      setAppointments(prev => prev.filter(a => a.id !== apptId));
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Cancel Failed", text2: err?.response?.data?.message || err?.message || "Unable to cancel appointment." });
    } finally {
      setCancellingId(null);
    }
  };

  const loadAvailableSlots = async (doctorId: string, date: string) => {
    if (!doctorId || !date) {
      setAvailableSlots([]);
      setBookingTime("");
      return;
    }
    try {
      setLoadingSlots(true);
      const slots = await getAvailableSlots(doctorId, date);
      setAvailableSlots(slots ?? []);
    } catch (error: any) {
      console.warn("Unable to load slots, falling back to manual time picker:", error?.message);
      setAvailableSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleCreateAppointment = async () => {
    if (!profile) return;
    setBookingModalError(null);
    setBookingDoctorError(null);
    setBookingDateError(null);
    setBookingTimeError(null);

    let hasValidationError = false;
    if (!bookingDoctorId) {
      setBookingDoctorError("Please select a doctor.");
      hasValidationError = true;
    }
    if (!bookingDate) {
      setBookingDateError("Please select an appointment date.");
      hasValidationError = true;
    }
    if (!bookingTime) {
      setBookingTimeError("Please select an appointment time.");
      hasValidationError = true;
    }

    if (hasValidationError) {
      setBookingModalError("Please fill in all required fields marked with *.");
      return;
    }

    try {
      setBookingLoading(true);
      const consent = await getConsentByType("APPOINTMENT_BOOKING");
      if (consent.status !== "GRANTED") {
        setPendingAppointmentAfterConsent(true);
        setShowConsentModal(true);
        setBookingLoading(false);
        return;
      }
    } catch (consentErr: any) {
      if (consentErr?.response?.status === 404) {
        setPendingAppointmentAfterConsent(true);
        setShowConsentModal(true);
        setBookingLoading(false);
        return;
      }
      console.warn("Consent check error:", consentErr);
      setPendingAppointmentAfterConsent(true);
      setShowConsentModal(true);
      setBookingLoading(false);
      return;
    }

    try {
      await submitAppointmentBooking();
    } catch (bookingErr: any) {
      const errorMsg =
        bookingErr?.response?.data?.message ||
        (typeof bookingErr?.response?.data === "string" ? bookingErr.response.data : null) ||
        bookingErr?.message ||
        "Unable to complete appointment booking.";
      setBookingModalError(errorMsg);
      Toast.show({
        type: "error",
        text1: "Booking Failed",
        text2: errorMsg,
      });
    } finally {
      setBookingLoading(false);
    }
  };

  const submitAppointmentBooking = async () => {
    if (!profile || !bookingDoctorId || !bookingDate || !bookingTime) return;

    let selectedDoc = doctors.find(d => String(d.id) === String(bookingDoctorId));
    if (!selectedDoc) {
      try {
        selectedDoc = await getDoctorById(bookingDoctorId);
      } catch (e) {
        // ignore
      }
    }

    if (!selectedDoc) {
      Toast.show({ type: "error", text1: "Doctor Not Found", text2: "Please select the doctor again." });
      return;
    }

    // Ensure departmentId and hospitalId are resolved from the selected doctor
    let targetHospitalId = selectedDoc.hospitalId || bookingHospitalId || profile.hospitalId;
    let targetDepartmentId = selectedDoc.departmentId;

    if (!targetDepartmentId || !targetHospitalId) {
      try {
        const fullDoc = await getDoctorById(selectedDoc.id);
        if (fullDoc) {
          targetHospitalId = fullDoc.hospitalId || targetHospitalId;
          targetDepartmentId = fullDoc.departmentId || targetDepartmentId;
        }
      } catch (e) {
        console.warn("Could not fetch detailed doctor for departmentId:", e);
      }
    }

    if (targetHospitalId) {
      await saveSelectedHospital(String(targetHospitalId));
    }

    const apptType = paramAppointmentType === "WALK_IN" ? "WALK_IN" : "ONLINE";
    const consultMode = apptType === "WALK_IN" ? "OPD" : "VIDEO";

    // Format time strictly to HH:mm
    const formattedTime = bookingTime.trim().slice(0, 5);

    await createAppointment({
      patientId: profile.id,
      doctorId: bookingDoctorId,
      hospitalId: targetHospitalId || undefined,
      departmentId: targetDepartmentId || undefined,
      appointmentDate: bookingDate,
      appointmentTime: formattedTime,
      appointmentType: apptType,
      consultationMode: consultMode,
      remarks: bookingReason.trim(),
    });

    Toast.show({
      type: "success",
      text1: "Appointment Scheduled",
      text2: "Your appointment has been booked successfully!",
    });

    setShowBookingModal(false);
    setShowConsentModal(false);
    setPendingAppointmentAfterConsent(false);
    setBookingDoctorId("");
    setBookingDate("");
    setBookingTime("");
    setAvailableSlots([]);
    setBookingReason("");
    setBookingDepartmentId("");
    setBookingHospitalId(profile.hospitalId || "");
    await loadData();
  };

  const handleConsentGranted = async () => {
    setShowConsentModal(false);
    if (!pendingAppointmentAfterConsent) return;
    try {
      setBookingLoading(true);
      await submitAppointmentBooking();
    } catch (error: any) {
      const errorMsg =
        error?.response?.data?.message ||
        (typeof error?.response?.data === "string" ? error.response.data : null) ||
        error?.message ||
        "Unable to book the appointment.";
      setBookingModalError(errorMsg);
      Toast.show({
        type: "error",
        text1: "Booking Failed",
        text2: errorMsg,
      });
    } finally {
      setBookingLoading(false);
      setPendingAppointmentAfterConsent(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  // Compute Stat Card Counts
  const upcomingVisitsCount = appointments.filter(a => a.appointmentStatus === "SCHEDULED" || a.appointmentStatus === "CHECKED_IN").length;
  const completedVisitsCount = appointments.filter(a => a.appointmentStatus === "COMPLETED").length;

  // Logged-in Patient Name & Email
  const patientDisplayName = profile
    ? profile.accountName || `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || sessionUser?.name || "Patient"
    : sessionUser?.name || sessionUser?.username || "Patient";

  const patientDisplayEmail = sessionUser?.email || profile?.email || "patient@healthnexus.com";

  if (loading) {
    return (
      <LoadingIndicator
        message="Loading Patient Portal..."
        color="#0284C7"
        fullScreen={true}
        variant="all"
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F4F8FC" />
      <LinearGradient
        colors={["#F4F8FC", "#EBF3FA", "#F3E8FF"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientContainer}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 100 + insets.bottom },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >

          {/* Top Bar Logo & Navigation */}
          <View style={styles.topNavbar}>
            <View style={styles.logoRow}>
              <View style={styles.logoIconContainer}>
                <Ionicons name="medical" size={22} color="#0EA5E9" />
              </View>
              <View>
                <View style={{ flexDirection: "row", alignItems: "baseline" }}>
                  <Text style={styles.logoTitleBold}>Health</Text>
                  <Text style={styles.logoTitleTeal}>Nexus</Text>
                </View>
                <Text style={styles.logoSubtext}>Your Health. Our Priority.</Text>
              </View>
            </View>

            <View style={styles.topNavbarRight}>
              <NotificationBell
                portalRole="patient"
                size={20}
                color="#334155"
                style={styles.notificationBtn}
              />

              <TouchableOpacity style={styles.topLogoutBtn} onPress={handleLogout} activeOpacity={0.8}>
                <Ionicons name="log-out-outline" size={18} color="#334155" />
                <Text style={styles.topLogoutText}>Logout</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Patient Hero Banner Card */}
          <Animated.View style={{ opacity: heroFade, transform: [{ translateY: heroSlide }] }}>
            <View style={styles.heroBannerCard}>
              <LinearGradient
                colors={["#0284C7", "#06B6D4"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroBannerGradient}
              >
                <View style={styles.heroMainRow}>
                  <View style={styles.heroLeftInfo}>
                    <TouchableOpacity style={styles.avatarWrapper} onPress={() => router.push("/patient/profile")} activeOpacity={0.85}>
                      <View style={styles.avatarCircleBg}>
                        {profileImageUri ? (
                          <Image
                            source={{ uri: profileImageUri }}
                            style={{
                              width: 58,
                              height: 58,
                              borderRadius: 29,
                            }}
                          />
                        ) : (
                          <Ionicons name="person" size={32} color="#0284C7" />
                        )}
                      </View>
                      <View style={styles.cameraIconBadge}>
                        <Ionicons name="camera" size={10} color="#FFFFFF" />
                      </View>
                      <View style={styles.onlineStatusDot} />
                    </TouchableOpacity>

                    <View style={styles.heroTextGroup}>
                      <Text style={styles.greetingSubText}>Good Morning,</Text>
                      <Text style={styles.greetingNameText}>{patientDisplayName}</Text>
                      <View style={styles.roleEmailRow}>
                        <Text style={styles.roleBadgeText}>Patient</Text>
                        <Text style={styles.emailDotSeparator}>{"\u2022"}</Text>
                        <Ionicons name="mail-outline" size={12} color="rgba(255,255,255,0.9)" />
                        <Text style={styles.heroEmailText} numberOfLines={1}>{patientDisplayEmail}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.heroActionButtonsRow}>
                    <TouchableOpacity
                      style={styles.heroIconBtn}
                      onPress={() => router.push("/patient/profile")}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="person-outline" size={18} color="#0284C7" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.heroIconBtn}
                      onPress={() => router.push("/patient/privacy-settings")}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="shield-checkmark-outline" size={18} color="#7C3AED" />
                    </TouchableOpacity>
                  </View>
                </View>
              </LinearGradient>
            </View>
          </Animated.View>

          {/* 4 Summary Stat Cards Grid */}
          <Animated.View style={{ opacity: statsFade, transform: [{ translateY: statsSlide }] }}>
            <View style={styles.statsGrid}>
              <TouchableOpacity style={styles.statCardBlue} activeOpacity={0.8}>
                <View style={styles.statTopRow}>
                  <View style={[styles.statIconBox, { backgroundColor: "#E0F2FE" }]}>
                    <Ionicons name="calendar-outline" size={20} color="#0284C7" />
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </View>
                <Text style={styles.statLabel}>Upcoming Visits</Text>
                <Text style={styles.statCount}>{upcomingVisitsCount}</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.statCardGreen} activeOpacity={0.8}>
                <View style={styles.statTopRow}>
                  <View style={[styles.statIconBox, { backgroundColor: "#D1FAE5" }]}>
                    <Ionicons name="checkmark-circle-outline" size={20} color="#10B981" />
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </View>
                <Text style={styles.statLabel}>Completed Visits</Text>
                <Text style={styles.statCount}>{completedVisitsCount}</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.statCardPurple} activeOpacity={0.8}>
                <View style={styles.statTopRow}>
                  <View style={[styles.statIconBox, { backgroundColor: "#F3E8FF" }]}>
                    <Ionicons name="document-text-outline" size={20} color="#8B5CF6" />
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </View>
                <Text style={styles.statLabel}>Prescriptions</Text>
                <Text style={styles.statCount}>0</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.statCardPink} activeOpacity={0.8}>
                <View style={styles.statTopRow}>
                  <View style={[styles.statIconBox, { backgroundColor: "#FCE7F3" }]}>
                    <Ionicons name="heart-outline" size={20} color="#EC4899" />
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </View>
                <Text style={styles.statLabel}>Health Records</Text>
                <Text style={styles.statCount}>0</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>

          <Animated.View style={{ opacity: cardsFade, transform: [{ translateY: cardsSlide }] }}>
            {(needsProfile || isEditing) ? (
              /* Profile Completion Form */
              <View style={styles.profileFormPageWrapper}>
                <View style={styles.profileFormHeaderGroup}>
                  <Text style={styles.profileFormMainTitle}>Complete Your Profile</Text>
                  <Text style={styles.profileFormMainSub}>
                    Please provide your details so we can give you a better and more personalized healthcare experience.
                  </Text>

                  {/* Progress bar indicator */}
                  <View style={styles.progressBarTrack}>
                    <View style={styles.progressBarFill} />
                  </View>
                </View>

                {/* Card 1: Hospital & Medical Details */}
                <View style={styles.profileSectionCard}>
                  <View style={styles.sectionHeaderTitleRow}>
                    <View style={[styles.sectionHeaderBadge, { backgroundColor: "#E0F2FE" }]}>
                      <Ionicons name="business" size={18} color="#0284C7" />
                    </View>
                    <Text style={styles.sectionCardTitleText}>Hospital & Medical Details</Text>
                    <View style={styles.stepNumBadge}>
                      <Text style={styles.stepNumText}>1</Text>
                    </View>
                  </View>

                  <View style={{ marginTop: 14 }}>
                    <CustomSelect
                      label="Hospital Name *"
                      value={selectedHospitalId}
                      onValueChange={setSelectedHospitalId}
                      placeholder="-- Select Hospital --"
                      options={hospitals.map((h) => ({ label: h.hospitalName, value: h.id }))}
                    />

                    <View style={styles.formRowGroup}>
                      <View style={{ flex: 1 }}>
                        <CustomSelect
                          label="Gender *"
                          value={gender}
                          onValueChange={setGender}
                          options={[
                            { label: "Male", value: "MALE" },
                            { label: "Female", value: "FEMALE" },
                            { label: "Other", value: "OTHER" },
                          ]}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <CustomSelect
                          label="Blood Group *"
                          value={bloodGroup}
                          onValueChange={setBloodGroup}
                          placeholder="Select Blood Group"
                          options={[
                            { label: "Select Blood Group", value: "" },
                            { label: "A+", value: "A_POSITIVE" },
                            { label: "A-", value: "A_NEGATIVE" },
                            { label: "B+", value: "B_POSITIVE" },
                            { label: "B-", value: "B_NEGATIVE" },
                            { label: "AB+", value: "AB_POSITIVE" },
                            { label: "AB-", value: "AB_NEGATIVE" },
                            { label: "O+", value: "O_POSITIVE" },
                            { label: "O-", value: "O_NEGATIVE" },
                          ]}
                        />
                      </View>
                    </View>

                    <CustomDatePicker
                      label="Date of Birth *"
                      value={dateOfBirth}
                      onChange={setDateOfBirth}
                      maximumDate={new Date()}
                    />
                  </View>
                </View>

                {/* Card 2: Emergency Contact */}
                <View style={styles.profileSectionCard}>
                  <View style={styles.sectionHeaderTitleRow}>
                    <View style={[styles.sectionHeaderBadge, { backgroundColor: "#F3E8FF" }]}>
                      <Ionicons name="person" size={18} color="#7C3AED" />
                    </View>
                    <Text style={styles.sectionCardTitleText}>Emergency Contact</Text>
                    <View style={styles.stepNumBadge}>
                      <Text style={styles.stepNumText}>2</Text>
                    </View>
                  </View>

                  <View style={{ marginTop: 14 }}>
                    <CustomInput label="Emergency Contact Name *" placeholder="John Doe" value={emergencyContactName} onChangeText={setEmergencyContactName} />
                    <View style={styles.formRowGroup}>
                      <View style={{ flex: 1 }}>
                        <CustomInput label="Emergency Phone *" placeholder="+91 98765 43210" value={emergencyContactPhone} onChangeText={setEmergencyContactPhone} keyboardType="phone-pad" maxLength={10} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <CustomInput label="Relationship *" placeholder="Father / Spouse" value={relationship} onChangeText={setRelationship} />
                      </View>
                    </View>
                  </View>
                </View>

                {/* Card 3: Residential Address */}
                <View style={styles.profileSectionCard}>
                  <View style={styles.sectionHeaderTitleRow}>
                    <View style={[styles.sectionHeaderBadge, { backgroundColor: "#E0E7FF" }]}>
                      <Ionicons name="location" size={18} color="#4338CA" />
                    </View>
                    <Text style={styles.sectionCardTitleText}>Residential Address</Text>
                    <View style={styles.stepNumBadge}>
                      <Text style={styles.stepNumText}>3</Text>
                    </View>
                  </View>

                  <View style={{ marginTop: 14 }}>
                    <CustomInput label="Address *" placeholder="123 Main Street" value={address} onChangeText={setAddress} />
                    <View style={styles.formRowGroup}>
                      <View style={{ flex: 1 }}>
                        <CustomInput label="City *" placeholder="City" value={city} onChangeText={setCity} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <CustomInput label="State *" placeholder="State" value={state} onChangeText={setState} />
                      </View>
                    </View>
                    <CustomInput label="Pincode *" placeholder="560001" value={postalCode} onChangeText={setPostalCode} keyboardType="numeric" maxLength={6} />
                  </View>
                </View>

                {/* Primary Action Button */}
                <TouchableOpacity
                  style={styles.saveProfileGradientBtn}
                  onPress={handleSaveProfile}
                  activeOpacity={0.85}
                  disabled={savingProfile}
                >
                  {savingProfile ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.saveProfileGradientBtnText}>Save & Continue</Text>
                      <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              /* My Appointment Records Section */
              <View style={styles.mainSectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionTitleGroup}>
                    <View style={[styles.sectionIconCircle, { backgroundColor: "#E0F2FE" }]}>
                      <Ionicons name="calendar-outline" size={20} color="#0284C7" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionTitleText}>My Appointment Records</Text>
                      <Text style={styles.sectionSubText}>View and manage your past and upcoming appointments</Text>
                    </View>
                  </View>
                </View>

                {appointments.length === 0 ? (
                  <View style={styles.emptyGraphicCard}>
                    <View style={styles.graphicCircleBlue}>
                      <Ionicons name="calendar-clear-outline" size={44} color="#0284C7" />
                    </View>
                    <Text style={styles.graphicTitle}>No appointments booked yet.</Text>
                    <Text style={styles.graphicSub}>Schedule your next appointment with your doctor.</Text>

                    <TouchableOpacity
                      style={styles.bookAppointmentOutlineBtn}
                      onPress={() => setShowBookingModal(true)}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="calendar-outline" size={16} color="#0284C7" />
                      <Text style={styles.bookAppointmentOutlineBtnText}>Book Appointment</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.appointmentsList}>
                    {appointments.map(appt => (
                      <View key={appt.id} style={styles.appointmentItemCard}>
                        <View style={styles.apptHeaderRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.apptDocName}>
                              {appt.doctorName
                                ? (appt.doctorName.startsWith("Dr.") ? appt.doctorName : `Dr. ${appt.doctorName}`)
                                : "Doctor"}
                            </Text>
                            <Text style={styles.apptDeptText}>{appt.departmentName || "General Consultation"}</Text>
                          </View>
                          <View style={styles.statusBadgePill}>
                            <Text style={styles.statusBadgePillText}>{appt.appointmentStatus}</Text>
                          </View>
                        </View>

                        <View style={styles.apptMetaRow}>
                          <View style={styles.apptMetaItem}>
                            <Ionicons name="calendar-outline" size={13} color="#64748B" />
                            <Text style={styles.apptMetaText}>{appt.appointmentDate || "-"}</Text>
                          </View>
                          <View style={styles.apptMetaItem}>
                            <Ionicons name="time-outline" size={13} color="#64748B" />
                            <Text style={styles.apptMetaText}>{appt.appointmentTime || "-"}</Text>
                          </View>
                        </View>

                        {appt.appointmentStatus === "SCHEDULED" && (
                          <TouchableOpacity
                            style={styles.cancelApptBtn}
                            onPress={() => handleCancelAppointment(appt.id)}
                            disabled={cancellingId === appt.id}
                          >
                            {cancellingId === appt.id ? (
                              <ActivityIndicator size="small" color="#DC2626" />
                            ) : (
                              <Text style={styles.cancelApptBtnText}>Cancel Appointment</Text>
                            )}
                          </TouchableOpacity>
                        )}
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          </Animated.View>

        </ScrollView>

        {/* Bottom Nav Bar */}
        <View style={styles.bottomTabBar}>
          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => {
              setIsEditing(false);
              setActiveTab("home");
            }}
          >
            <Ionicons name="home" size={22} color={activeTab === "home" ? "#0EA5E9" : "#94A3B8"} />
            <Text style={[styles.tabLabel, activeTab === "home" ? styles.tabLabelActive : null]}>Home</Text>
            {activeTab === "home" && <View style={styles.tabActiveIndicator} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => setShowBookingModal(true)}
          >
            <Ionicons name="calendar-outline" size={22} color="#94A3B8" />
            <Text style={styles.tabLabel}>Appointments</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => Toast.show({ type: "info", text1: "Records", text2: "Health records section." })}
          >
            <Ionicons name="document-text-outline" size={22} color="#94A3B8" />
            <Text style={styles.tabLabel}>Records</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => router.push("/patient/privacy-settings")}
          >
            <Ionicons name="shield-outline" size={22} color="#94A3B8" />
            <Text style={styles.tabLabel}>Privacy</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => router.push("/patient/profile")}
          >
            <Ionicons name="person-outline" size={22} color={activeTab === "profile" ? "#0EA5E9" : "#94A3B8"} />
            <Text style={[styles.tabLabel, activeTab === "profile" ? styles.tabLabelActive : null]}>Profile</Text>
            {activeTab === "profile" && <View style={styles.tabActiveIndicator} />}
          </TouchableOpacity>
        </View>

        {/* Book Appointment Modal */}
        <Modal
          visible={showBookingModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowBookingModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCardContainer}>
              <View style={styles.modalHeaderRow}>
                <Text style={styles.modalTitle}>Book Appointment</Text>
                <TouchableOpacity onPress={() => setShowBookingModal(false)} style={styles.closeIconBtn}>
                  <Ionicons name="close" size={20} color="#64748B" />
                </TouchableOpacity>
              </View>
              <ScrollView style={{ maxHeight: 480, marginTop: 10 }} showsVerticalScrollIndicator={false}>
                <InlineAlert
                  type="error"
                  message={bookingModalError}
                  onDismiss={() => setBookingModalError(null)}
                />
                <CustomSelect
                  label="Select Hospital *"
                  value={bookingHospitalId}
                  onValueChange={(val) => {
                    setBookingHospitalId(val);
                    setBookingDepartmentId("");
                    setBookingDoctorId("");
                    setBookingTime("");
                    setAvailableSlots([]);
                    setBookingModalError(null);
                    void fetchModalDoctors(val);
                    void fetchModalDepartments(val);
                  }}
                  disabled={false}
                  placeholder="-- Select Hospital --"
                  options={(() => {
                    const listToDisplay = hospitals && hospitals.length > 0
                      ? hospitals
                      : (profile?.hospitalId
                          ? [{ id: profile.hospitalId, hospitalName: profile.hospitalName || "Registered Hospital" } as any]
                          : []);

                    return listToDisplay.map(h => {
                      const name = h.hospitalName || h.name || "Hospital";
                      const loc = h.city ? ` (${h.city})` : "";
                      return {
                        label: `${name}${loc}`,
                        value: String(h.id),
                      };
                    });
                  })()}
                />

                <CustomSelect
                  label="Select Department (Optional)"
                  value={bookingDepartmentId}
                  onValueChange={(val) => {
                    setBookingDepartmentId(val);
                    setBookingDoctorId("");
                    setBookingTime("");
                    setAvailableSlots([]);
                    setBookingModalError(null);
                  }}
                  disabled={loadingDepartments || modalDepartments.length === 0}
                  placeholder={
                    loadingDepartments
                      ? "Loading departments..."
                      : modalDepartments.length === 0
                      ? "-- No Departments Available --"
                      : "-- All Departments --"
                  }
                  options={[
                    { label: "-- All Departments --", value: "" },
                    ...modalDepartments.map((dept) => ({
                      label: dept.departmentName || dept.name || "Department",
                      value: String(dept.id),
                    })),
                  ]}
                />

                <CustomSelect
                  label="Select Doctor *"
                  value={bookingDoctorId}
                  onValueChange={(val) => {
                    setBookingDoctorId(val);
                    if (bookingDoctorError) setBookingDoctorError(null);
                    if (bookingModalError) setBookingModalError(null);
                    const matchedDoc = doctors.find(d => String(d.id) === String(val));
                    if (matchedDoc?.hospitalId) {
                      setBookingHospitalId(String(matchedDoc.hospitalId));
                    }
                    if (matchedDoc?.departmentId) {
                      setBookingDepartmentId(String(matchedDoc.departmentId));
                    }
                    if (val && bookingDate) {
                      void loadAvailableSlots(val, bookingDate);
                    }
                  }}
                  error={bookingDoctorError || undefined}
                  placeholder={loadingDoctors ? "Loading doctors..." : "-- Select Doctor --"}
                  disabled={loadingDoctors}
                  options={(() => {
                    let scopedDocs = bookingHospitalId
                      ? doctors.filter(d => !d.hospitalId || String(d.hospitalId) === String(bookingHospitalId))
                      : doctors;
                    if (bookingDepartmentId) {
                      scopedDocs = scopedDocs.filter(d => String(d.departmentId) === String(bookingDepartmentId));
                    }
                    return scopedDocs.map(d => {
                      const fullNameFromParts = [d.firstName, d.middleName, d.lastName].filter(Boolean).join(" ");
                      const rawName = d.accountName || d.fullName || d.name || fullNameFromParts || d.userName || "";
                      const cleanedName = rawName.replace(/^Dr\.\s*/i, "").trim();
                      const doctorName = cleanedName ? `Dr. ${cleanedName}` : `Doctor #${d.id ? String(d.id).slice(0, 6) : "N/A"}`;
                      const spec = d.specialization ? ` (${d.specialization})` : "General";
                      const hosp = d.hospitalName ? ` • ${d.hospitalName}` : "";
                      return { label: `${doctorName} (${spec})${hosp}`, value: String(d.id || "") };
                    });
                  })()}
                />

                {bookingDoctorId && (() => {
                  const selectedDoctorObj = doctors.find(d => String(d.id) === String(bookingDoctorId));
                  if (!selectedDoctorObj) return null;
                  const dept = selectedDoctorObj.departmentName || "General Consultation";
                  const hosp = selectedDoctorObj.hospitalName || "Hospital";
                  return (
                    <View style={{
                      backgroundColor: "#F0F9FF",
                      borderRadius: 12,
                      padding: 12,
                      marginBottom: 12,
                      borderWidth: 1,
                      borderColor: "#BAE6FD",
                    }}>
                      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
                        <Ionicons name="medical-outline" size={16} color="#0284C7" style={{ marginRight: 6 }} />
                        <Text style={{ fontSize: 13, fontWeight: "700", color: "#0369A1" }}>
                          Department: {dept}
                        </Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <Ionicons name="business-outline" size={16} color="#0284C7" style={{ marginRight: 6 }} />
                        <Text style={{ fontSize: 12, fontWeight: "500", color: "#0284C7" }}>
                          Hospital: {hosp}
                        </Text>
                      </View>
                    </View>
                  );
                })()}

                <CustomDatePicker
                  label="Appointment Date *"
                  value={bookingDate}
                  onChange={(d) => {
                    setBookingDate(d);
                    if (bookingDateError) setBookingDateError(null);
                    if (bookingModalError) setBookingModalError(null);
                    if (bookingDoctorId && d) {
                      void loadAvailableSlots(bookingDoctorId, d);
                    }
                  }}
                  minimumDate={new Date()}
                />
                {bookingDateError ? (
                  <Text style={{ fontSize: 12, color: "#DC2626", marginTop: -8, marginBottom: 10 }}>
                    {bookingDateError}
                  </Text>
                ) : null}

                {loadingSlots ? (
                  <ActivityIndicator size="small" color="#0284C7" style={{ marginVertical: 10 }} />
                ) : availableSlots.length > 0 ? (
                  <View style={{ marginBottom: 12 }}>
                    <CustomSelect
                      label="Available Time Slot *"
                      value={bookingTime}
                      onValueChange={(t) => {
                        setBookingTime(t);
                        if (bookingTimeError) setBookingTimeError(null);
                        if (bookingModalError) setBookingModalError(null);
                      }}
                      error={bookingTimeError || undefined}
                      placeholder="-- Select Time Slot --"
                      options={availableSlots.map(s => ({ label: s, value: s }))}
                    />
                    <TouchableOpacity
                      onPress={() => setAvailableSlots([])}
                      style={{ flexDirection: "row", alignItems: "center", alignSelf: "flex-end", marginTop: 4 }}
                    >
                      <Ionicons name="time-outline" size={14} color="#0284C7" />
                      <Text style={{ fontSize: 12, color: "#0284C7", marginLeft: 4, fontWeight: "600" }}>
                        Pick Custom Time Instead
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={{ marginBottom: 12 }}>
                    <CustomTimePicker
                      label="Appointment Time *"
                      value={bookingTime}
                      onChange={(t) => {
                        setBookingTime(t);
                        if (bookingTimeError) setBookingTimeError(null);
                        if (bookingModalError) setBookingModalError(null);
                      }}
                      placeholder="Select Appointment Time"
                    />
                    {bookingTimeError ? (
                      <Text style={{ fontSize: 12, color: "#DC2626", marginTop: 4, marginBottom: 4 }}>
                        {bookingTimeError}
                      </Text>
                    ) : null}
                    {Boolean(bookingDoctorId && bookingDate) && (
                      <TouchableOpacity
                        onPress={() => void loadAvailableSlots(bookingDoctorId, bookingDate)}
                        style={{ flexDirection: "row", alignItems: "center", alignSelf: "flex-end", marginTop: 4 }}
                      >
                        <Ionicons name="refresh" size={14} color="#0284C7" />
                        <Text style={{ fontSize: 12, color: "#0284C7", marginLeft: 4, fontWeight: "600" }}>
                          Check Available Slots
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                <CustomInput
                  label="Reason for Visit / Remarks"
                  placeholder="Briefly describe symptoms or reason..."
                  value={bookingReason}
                  onChangeText={setBookingReason}
                  multiline
                />

                <View style={styles.modalButtonRow}>
                  <TouchableOpacity onPress={() => setShowBookingModal(false)} style={styles.modalCancelBtn}>
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <PrimaryButton
                    title="Confirm Booking"
                    onPress={handleCreateAppointment}
                    loading={bookingLoading}
                    style={{ flex: 1 }}
                  />
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>

        <AppointmentConsentModal
          visible={showConsentModal}
          onCancel={() => {
            setShowConsentModal(false);
            setPendingAppointmentAfterConsent(false);
          }}
          onGranted={handleConsentGranted}
        />

        {/* Profile Image & Crop Modal */}
        <ImageCropperModal
          visible={showImageCropModal}
          imageUri={tempImageUri}
          onCancel={() => {
            setShowImageCropModal(false);
            setTempImageUri(null);
          }}
          onCropComplete={(croppedDataUrl: string) => {
            setProfileImageUri(croppedDataUrl);
            setShowImageCropModal(false);
            setTempImageUri(null);
            Toast.show({
              type: "success",
              text1: "Crop Applied",
              text2: "Profile picture updated successfully!",
            });
          }}
        />
      </LinearGradient>
      <FloatingChatWidget bottomOffset={82} />
      <Toast />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8FC" },
  gradientContainer: { flex: 1 },
  scrollContent: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 90, maxWidth: 640, alignSelf: "center", width: "100%" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F4F8FC" },
  loadingText: { marginTop: 12, fontSize: 14, color: "#64748B", fontWeight: "600" },

  // Top Navbar Styles
  topNavbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logoIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#E0F2FE",
    alignItems: "center",
    justifyContent: "center",
  },
  logoTitleBold: {
    fontSize: 20,
    fontWeight: "900",
    color: "#0F172A",
    letterSpacing: -0.5,
  },
  logoTitleTeal: {
    fontSize: 20,
    fontWeight: "900",
    color: "#0EA5E9",
    letterSpacing: -0.5,
  },
  logoSubtext: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
    marginTop: -2,
  },
  topNavbarRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  notificationBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  notificationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
    position: "absolute",
    top: 10,
    right: 11,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  topLogoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  topLogoutText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
  },

  // Hero Banner Card
  heroBannerCard: {
    borderRadius: 24,
    overflow: "hidden",
    marginBottom: 18,
    elevation: 6,
    boxShadow: "0px 8px 12px rgba(2, 132, 199, 0.2)",
  },
  heroBannerGradient: {
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  heroMainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
  },
  heroLeftInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1,
  },
  avatarWrapper: {
    position: "relative",
  },
  avatarCircleBg: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2.5,
    borderColor: "rgba(255,255,255,0.45)",
    overflow: "hidden",
  },
  onlineStatusDot: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: "#10B981",
    position: "absolute",
    bottom: 2,
    right: 2,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  heroTextGroup: {
    flex: 1,
    justifyContent: "center",
  },
  greetingSubText: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.85)",
  },
  greetingNameText: {
    fontSize: 20,
    fontWeight: "800",
    color: "#FFFFFF",
    marginVertical: 1,
    letterSpacing: -0.3,
  },
  roleEmailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
    flexWrap: "nowrap",
  },
  roleBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "rgba(255, 255, 255, 0.95)",
  },
  emailDotSeparator: {
    color: "rgba(255, 255, 255, 0.6)",
    fontSize: 12,
  },
  heroEmailText: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "500",
    flexShrink: 1,
  },
  heroActionButtonsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  heroIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },

  // 4 Summary Stat Cards Grid
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
    marginBottom: 18,
  },
  statCardBlue: {
    width: "48.5%",
    backgroundColor: "#F0F9FF",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E0F2FE",
  },
  statCardGreen: {
    width: "48.5%",
    backgroundColor: "#ECFDF5",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#D1FAE5",
  },
  statCardPurple: {
    width: "48.5%",
    backgroundColor: "#F5F3FF",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  statCardPink: {
    width: "48.5%",
    backgroundColor: "#FDF2F8",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#FCE7F3",
  },
  statTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  statIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
    marginBottom: 2,
  },
  statCount: {
    fontSize: 22,
    fontWeight: "900",
    color: "#0F172A",
  },

  // Main Section Cards
  mainSectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 18,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.8)",
    shadowColor: "#64748B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    gap: 10,
  },
  sectionTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  sectionIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitleText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  sectionSubText: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 1,
  },
  bookAppointmentTealBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#0EA5E9",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
  },
  bookAppointmentTealBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },

  // Empty Graphic Cards
  emptyGraphicCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#F1F5F9",
  },
  graphicCircleBlue: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#E0F2FE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  graphicTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  graphicSub: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 16,
  },
  bookAppointmentOutlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1.5,
    borderColor: "#0284C7",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
  },
  bookAppointmentOutlineBtnText: {
    color: "#0284C7",
    fontSize: 13,
    fontWeight: "700",
  },

  // Appointment Items
  appointmentsList: { gap: 12 },
  appointmentItemCard: {
    backgroundColor: "#F8FAFC",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  apptHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  apptDocName: { fontSize: 16, fontWeight: "800", color: "#0F172A" },
  apptDeptText: { fontSize: 13, color: "#64748B", marginTop: 2 },
  statusBadgePill: {
    backgroundColor: "#E0F2FE",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgePillText: { fontSize: 11, fontWeight: "700", color: "#0284C7" },
  apptMetaRow: { flexDirection: "row", gap: 16, marginTop: 10 },
  apptMetaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  apptMetaText: { fontSize: 12, color: "#64748B", fontWeight: "600" },
  cancelApptBtn: {
    marginTop: 12,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  cancelApptBtnText: { color: "#DC2626", fontSize: 13, fontWeight: "700" },

  // Privacy & Consent Settings (Image 2 Toggle Styling)
  manageSettingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F3E8FF",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  manageSettingsBtnText: { fontSize: 12, fontWeight: "700", color: "#7C3AED" },
  consentItemsContainer: { gap: 12 },
  consentCardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  consentItemTitle: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  consentItemSub: { fontSize: 12, color: "#64748B", marginTop: 2 },
  consentActionPillsGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  consentPillBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  consentPillRevokedActive: {
    backgroundColor: "#FEE2E2",
    borderColor: "#FCA5A5",
  },
  consentPillRevokedInactive: {
    backgroundColor: "#FFFFFF",
    borderColor: "#CBD5E1",
  },
  consentPillTextRevokedActive: {
    color: "#DC2626",
    fontWeight: "800",
    fontSize: 12,
  },
  consentPillTextRevokedInactive: {
    color: "#94A3B8",
    fontWeight: "600",
    fontSize: 12,
  },
  consentPillGrantActive: {
    backgroundColor: "#ECFDF5",
    borderColor: "#6EE7B7",
  },
  consentPillGrantInactive: {
    backgroundColor: "#FFFFFF",
    borderColor: "#CBD5E1",
  },
  consentPillTextGrantActive: {
    color: "#059669",
    fontWeight: "800",
    fontSize: 12,
  },
  consentPillTextGrantInactive: {
    color: "#94A3B8",
    fontWeight: "600",
    fontSize: 12,
  },

  // Bottom Navigation Bar
  bottomTabBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 64,
    marginHorizontal: 16,
    marginBottom: "4%",
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.7)",
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 10,
  },
  tabItem: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    position: "relative",
    height: "100%",
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#94A3B8",
    marginTop: 2,
  },
  tabLabelActive: {
    color: "#0EA5E9",
    fontWeight: "700",
  },
  tabActiveIndicator: {
    position: "absolute",
    bottom: 0,
    width: 24,
    height: 3,
    backgroundColor: "#0EA5E9",
    borderRadius: 1.5,
  },

  // Modals & Profile Page
  modalOverlay: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.45)", justifyContent: "center", alignItems: "center", padding: 18 },
  modalCardContainer: { backgroundColor: "#FFFFFF", borderRadius: 24, padding: 20, width: "100%", maxWidth: 480 },
  modalHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  closeIconBtn: { padding: 4 },
  modalTitle: { fontSize: 20, fontWeight: "800", color: "#0F172A" },
  modalButtonRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  modalCancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: "#F1F5F9", alignItems: "center" },
  modalCancelText: { color: "#475569", fontWeight: "700" },
  // Complete Your Profile Form Redesign Styles
  profileFormPageWrapper: {
    gap: 16,
    marginBottom: 24,
  },
  profileFormHeaderGroup: {
    marginBottom: 4,
  },
  profileFormMainTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  profileFormMainSub: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 4,
    lineHeight: 19,
  },
  progressBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E2E8F0",
    marginTop: 12,
    overflow: "hidden",
    width: "100%",
  },
  progressBarFill: {
    width: "50%",
    height: "100%",
    backgroundColor: "#0EA5E9",
    borderRadius: 3,
  },

  profileSectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.9)",
    shadowColor: "#0EA5E9",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  sectionHeaderTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  sectionHeaderBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionCardTitleText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  stepNumBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#E0F2FE",
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#0284C7",
  },
  formRowGroup: {
    flexDirection: "row",
    gap: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 6,
  },
  pickerContainer: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    overflow: "hidden",
    justifyContent: "center",
    marginBottom: 12,
  },

  saveProfileGradientBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: "#0EA5E9",
    marginTop: 8,
    shadowColor: "#0EA5E9",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  saveProfileGradientBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },

  cameraIconBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },

  // Crop Modal Styles
  cropModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },
  cropModalContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 20,
    width: "100%",
    maxWidth: 420,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  cropModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  cropModalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  cropModalSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  cropModalCloseXBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  cropPreviewArea: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
  },
  cropCircleFrame: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 3,
    borderColor: "#0EA5E9",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
  cropPreviewImage: {
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  dragHelpText: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 8,
    fontWeight: "600",
  },
  cropControlBlock: {
    marginVertical: 12,
    gap: 14,
  },
  controlSectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    textAlign: "center",
    marginBottom: 6,
  },
  panPadContainer: {
    alignItems: "center",
  },
  panPadRow: {
    flexDirection: "row",
    justifyContent: "center",
  },
  panPadRowMiddle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 4,
  },
  panBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#E0F2FE",
    alignItems: "center",
    justifyContent: "center",
  },
  panCenterBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  zoomControlsContainer: {
    alignItems: "center",
  },
  cropControlRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  zoomControlBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E0F2FE",
    alignItems: "center",
    justifyContent: "center",
  },
  zoomText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
    minWidth: 70,
    textAlign: "center",
  },
  cropModalFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 14,
  },
  cropModalFooterCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  cropModalFooterCancelText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#475569",
  },
  cropModalFooterSaveBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: "#0284C7",
    shadowColor: "#0284C7",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  cropModalFooterSaveText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
