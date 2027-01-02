import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  FlatList,
  StatusBar,
  ActivityIndicator,
  TextInput,
  Modal,
  Platform,
  Image,
  Alert,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";

import { getUserSession } from "../../src/storage/AuthStorage";
import DeleteProfileButton from "../../src/components/buttons/DeleteProfileButton";
import {
  getMyPatientProfile,
  PatientResponse,
  createPatientProfile,
  updatePatientProfile,
} from "../../src/services/PatientService";
import {
  getAppointmentsByPatient,
  AppointmentResponse,
  createAppointment,
  deleteAppointment,
  getAvailableSlots,
} from "../../src/services/AppointmentService";
import {
  searchDoctorsForPatient,
  DoctorResponse,
} from "../../src/services/DoctorService";
import {
  getAllHospitals,
  HospitalResponse,
} from "../../src/services/HospitalService";

import ConsentModal from "../../src/components/modals/ConsentModal";
import { getMyProfile, updateMyProfile } from "../../src/services/UserService";
import {
  VIDEO_CONSULTATION_ENABLED,
  VideoSignalMessage,
  sendVideoSignal,
  subscribeIncomingVideoCalls,
} from "../../src/services/VideoSignalingService";
import IncomingCallBanner from "../../src/components/video/IncomingCallBanner";
import VideoConsultationModal from "../../src/components/video/VideoConsultationModal";

export default function PatientHomeScreen() {
  const router = useRouter();
  const { doctorId, appointmentType } = useLocalSearchParams<{
    doctorId?: string;
    appointmentType?: string;
  }>();

  const [sessionUser, setSessionUser] = useState<any>(null);
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isTablet = width >= 768;
  const horizontalPadding = isTablet ? 28 : isCompact ? 14 : 20;
  const [profile, setProfile] = useState<PatientResponse | null>(null);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [showFullPatientCode, setShowFullPatientCode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<AppointmentResponse[]>([]);

  const [needsProfile, setNeedsProfile] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [hospitals, setHospitals] = useState<HospitalResponse[]>([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState("");
  const [bloodGroup, setBloodGroup] = useState("O_POSITIVE");
  const [gender, setGender] = useState("MALE");
  const [showBloodGroupDropdown, setShowBloodGroupDropdown] = useState(false);
  const [showGenderDropdown, setShowGenderDropdown] = useState(false);
  const [dobDropdownPart, setDobDropdownPart] = useState<
    "YEAR" | "MONTH" | "DAY" | null
  >(null);
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [dobDate, setDobDate] = useState<Date | null>(null);
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [relationship, setRelationship] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");

  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingDoctorId, setBookingDoctorId] = useState("");
  const [bookingAppointmentType, setBookingAppointmentType] = useState<
    "ONLINE" | "WALK_IN"
  >("ONLINE");
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookingReason, setBookingReason] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingErrors, setBookingErrors] = useState({
    doctor: "",
    date: "",
    time: "",
    reason: "",
  });
  const [bookingFormError, setBookingFormError] = useState("");
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmedAppointment, setConfirmedAppointment] =
    useState<AppointmentResponse | null>(null);
  const [showConsentModal, setShowConsentModal] = useState(false);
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
  const [activeTab, setActiveTab] = useState<
    "Upcoming" | "Pending" | "Completed" | "Cancelled" | "No Show"
  >("Upcoming");

  const formatApptDate = (dateStr?: string) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatApptTime = (timeStr?: string) => {
    if (!timeStr) return "—";
    const parts = timeStr.split(":");
    if (parts.length < 2) return timeStr;
    const h = parseInt(parts[0], 10);
    const m = parts[1];
    const ampm = h >= 12 ? "PM" : "AM";
    const hours = h % 12 || 12;
    return `${String(hours).padStart(2, "0")}:${m} ${ampm}`;
  };

  const handleLogout = () => {
    router.push("/logout?role=patient");
  };

  const loadData = async (isActive = true) => {
    try {
      setLoading(true);
      const session = await getUserSession();
      if (!isActive) return;
      if (!session || (session.role || "").toUpperCase() !== "PATIENT") {
        router.replace("/select-portal");
        return;
      }
      setSessionUser(session);
      if (session) {
        setFullName(
          `${session.firstName || ""} ${session.lastName || ""}`.trim(),
        );
        const sessionPhone = session.phoneNumber || session.phone || "";
        if (sessionPhone) {
          setPhoneNumber(sessionPhone);
        } else {
          getMyProfile()
            .then((u: any) => {
              if (!isActive) return;
              const accountPhone = u?.phoneNumber || u?.phone || "";
              if (accountPhone) {
                setPhoneNumber(accountPhone);
                setSessionUser((prev: any) =>
                  prev ? { ...prev, phoneNumber: accountPhone } : prev,
                );
              }
            })
            .catch(() => {});
        }
      }

      if (session?.id) {
        try {
          const foundProfile = await getMyPatientProfile();
          if (!isActive) return;
          setProfile(foundProfile);
          if (foundProfile.profilePicture) {
            setProfileImage(foundProfile.profilePicture);
          } else {
            setProfileImage(null);
          }
          const patientAppts = await getAppointmentsByPatient(foundProfile.id);
          if (!isActive) return;
          const owned = patientAppts.filter(
            (a: any) => a.patientId === foundProfile.id,
          );
          setAppointments(owned);
          setNeedsProfile(false);
        } catch (err: any) {
          if (err?.response?.status === 404) {
            setNeedsProfile(true);
            const data = await getAllHospitals();
            setHospitals(data.content);
            if (data.content.length > 0) {
              setSelectedHospitalId(data.content[0].id);
            }
          } else {
            throw err;
          }
        }
      }

      const docList = await searchDoctorsForPatient({ page: 0, size: 50 });
      if (!isActive) return;
      setDoctors(docList.content);
    } catch (err: any) {
      if (!isActive) return;
      Toast.show({
        type: "error",
        text1: "Error loading dashboard",
        text2: err?.message || "Failed to load patient history",
      });
    } finally {
      if (isActive) setLoading(false);
    }
  };

  const persistAvatar = async (base64String: string | null) => {
    if (sessionUser?.id) {
      try {
        await updateMyProfile({
          profilePicture: base64String ?? undefined,
        });
        Toast.show({ type: "success", text1: "Profile photo updated!" });
      } catch (err: any) {
        Toast.show({
          type: "error",
          text1: "Failed to update profile photo",
          text2:
            err?.response?.data?.message ||
            err?.message ||
            "Unable to update profile photo.",
        });
      }
    }
  };

  const processPickedAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    let base64Data = asset.base64 || "";
    if (!base64Data && asset.uri) {
      if (asset.uri.startsWith("data:")) {
        const commaIdx = asset.uri.indexOf(",");
        if (commaIdx !== -1) {
          base64Data = asset.uri.slice(commaIdx + 1);
        }
      } else if (Platform.OS === "web") {
        const resp = await fetch(asset.uri);
        const blob = await resp.blob();
        base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const res = String(reader.result || "");
            const idx = res.indexOf(",");
            resolve(idx !== -1 ? res.slice(idx + 1) : res);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }
    }

    if (!base64Data) {
      Toast.show({
        type: "error",
        text1: "Upload Failed",
        text2: "Could not read selected image.",
      });
      return;
    }

    const sizeInBytes = (base64Data.length * 3) / 4;
    if (sizeInBytes > 2 * 1024 * 1024) {
      Toast.show({
        type: "error",
        text1: "Image too large",
        text2: "Please select an image smaller than 2MB.",
      });
      return;
    }

    setProfileImage(base64Data);
    await persistAvatar(base64Data);
  };

  const pickFromLibrary = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        await processPickedAsset(result.assets[0]);
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error picking image",
        text2: err?.message || "Unable to open image library.",
      });
    }
  };

  const takePhotoWithCamera = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Toast.show({
          type: "error",
          text1: "Permission Required",
          text2: "Camera permission is required to take a photo.",
        });
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        await processPickedAsset(result.assets[0]);
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Camera Error",
        text2: err?.message || "Unable to open camera.",
      });
    }
  };

  const handleAvatarPress = async () => {
    if (Platform.OS === "web") {
      await pickFromLibrary();
      return;
    }

    Alert.alert("Profile Photo", "Choose an option", [
      {
        text: "Take Photo",
        onPress: takePhotoWithCamera,
      },
      {
        text: "Choose from Library",
        onPress: pickFromLibrary,
      },
      ...(profileImage
        ? [
            {
              text: "Remove Photo",
              style: "destructive" as any,
              onPress: async () => {
                setProfileImage(null);
                await persistAvatar(null);
              },
            },
          ]
        : []),
      {
        text: "Cancel",
        style: "cancel",
      },
    ]);
  };

  const handleEditProfile = () => {
    if (profile) {
      setSelectedHospitalId(
        profile.hospitalId || (hospitals.length > 0 ? hospitals[0].id : ""),
      );
      setBloodGroup(profile.bloodGroup || "O_POSITIVE");
      setGender(profile.gender || "MALE");
      setDateOfBirth(profile.dateOfBirth || "");
      if (profile.dateOfBirth) {
        const parsed = new Date(profile.dateOfBirth + "T00:00:00");
        if (!isNaN(parsed.getTime())) setDobDate(parsed);
      }
      setFullName(
        profile.accountName ||
          (sessionUser
            ? `${sessionUser.firstName || ""} ${sessionUser.lastName || ""}`.trim()
            : ""),
      );
      setPhoneNumber(sessionUser?.phoneNumber || sessionUser?.phone || "");
      setEmergencyContactName(profile.emergencyContactName || "");
      setEmergencyContactPhone(profile.emergencyContactPhone || "");
      setRelationship(profile.relationship || "");
      setAddress(profile.address || "");
      setCity(profile.city || "");
      setState(profile.state || "");
      setPostalCode(profile.postalCode || "");
      setNeedsProfile(true);
      setIsEditing(true);
    }
  };

  const handleSaveProfile = async () => {
    try {
      setSavingProfile(true);

      const codeRegex = /^[A-Za-z0-9]+$/;
      const phoneRegex = /^[0-9]{10}$/;
      const postalRegex = /^[0-9]{6}$/;

      if (!selectedHospitalId) {
        Toast.show({
          type: "error",
          text1: "Validation Error",
          text2: "Please select a hospital.",
        });
        return;
      }
      if (!dateOfBirth || !dateOfBirth.trim()) {
        Toast.show({
          type: "error",
          text1: "Validation Error",
          text2: "Please enter your date of birth.",
        });
        return;
      }
      if (!fullName || !fullName.trim()) {
        Toast.show({
          type: "error",
          text1: "Validation Error",
          text2: "Please enter your full name.",
        });
        return;
      }

      let dateFormatted = dateOfBirth.trim();
      if (dateFormatted.includes("-")) {
        const parts = dateFormatted.split("-");
        if (parts.length === 3) {
          const y = parts[0];
          const m = parts[1].padStart(2, "0");
          const d = parts[2].padStart(2, "0");
          dateFormatted = `${y}-${m}-${d}`;
        }
      }

      let firstName = "None";
      let middleName = "None";
      let lastName = "None";
      const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
      if (nameParts.length >= 3) {
        firstName = nameParts[0];
        middleName = nameParts[1];
        lastName = nameParts.slice(2).join(" ");
      } else if (nameParts.length === 2) {
        firstName = nameParts[0];
        middleName = "None";
        lastName = nameParts[1];
      } else if (nameParts.length === 1) {
        firstName = nameParts[0];
        middleName = "None";
        lastName = "User";
      }

      const cleanedPhone = phoneNumber.trim();
      if (cleanedPhone && !/^[0-9]{10}$/.test(cleanedPhone)) {
        Toast.show({
          type: "error",
          text1: "Invalid Phone Number",
          text2: "Phone number must be exactly 10 digits",
        });
        return;
      }

      if (sessionUser?.id) {
        await updateMyProfile({
          firstName,
          lastName,
          ...(cleanedPhone ? { phoneNumber: cleanedPhone } : {}),
          ...(profileImage !== null ? { profilePicture: profileImage } : {}),
        });
        setSessionUser((prev: any) =>
          prev ? { ...prev, firstName, lastName, phoneNumber: cleanedPhone || prev.phoneNumber } : prev,
        );
      }

      const payload = {
        accountId: sessionUser.id,
        hospitalId:
          selectedHospitalId ||
          (hospitals.length > 0 ? hospitals[0].id : undefined),
        bloodGroup: bloodGroup,
        gender: gender,
        dateOfBirth: dateFormatted,
        emergencyContactName: profile?.emergencyContactName || "N/A",
        emergencyContactPhone: emergencyContactPhone.trim() || null,
        relationship: profile?.relationship || "N/A",
        address: profile?.address || "N/A",
        city: profile?.city || "N/A",
        state: profile?.state || "N/A",
        postalCode: profile?.postalCode || "000000",
      };

      if (isEditing && profile) {
        await updatePatientProfile(profile.id, payload);
        Toast.show({ type: "success", text1: "Profile Updated!" });
      } else {
        await createPatientProfile(payload);
        Toast.show({ type: "success", text1: "Profile Created!" });
      }
      setIsEditing(false);
      loadData();
    } catch (err: any) {
      const data = err?.response?.data;
      const fieldErrors = data?.errors
        ? Object.values(data.errors).filter(Boolean).join(" ")
        : "";
      Toast.show({
        type: "error",
        text1: "Error Saving Profile",
        text2:
          fieldErrors ||
          data?.message ||
          err?.message ||
          "Please try again.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelAppointment = async (apptId: string) => {
    try {
      setCancellingId(apptId);
      await deleteAppointment(apptId);
      Toast.show({
        type: "success",
        text1: "Appointment Cancelled",
        text2: "Your appointment has been cancelled.",
      });
      setAppointments((prev) => prev.filter((a) => a.id !== apptId));
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Cancel Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to cancel appointment.",
      });
    } finally {
      setCancellingId(null);
    }
  };

  const handleCreateAppointment = async () => {
    if (!profile) return;

    setBookingFormError("");
    const errs = { doctor: "", date: "", time: "", reason: "" };
    let valid = true;

    if (!bookingDoctorId) {
      errs.doctor = "Please select a doctor.";
      valid = false;
    }

    if (!selectedDate) {
      errs.date = "Please select an appointment date.";
      valid = false;
    }

    if (!selectedTime) {
      errs.time = "Please select an appointment time.";
      valid = false;
    }

    if (!bookingReason.trim()) {
      errs.reason = "Please enter a reason for the visit.";
      valid = false;
    } else if (bookingReason.trim().length < 3) {
      errs.reason = "Reason must be at least 3 characters.";
      valid = false;
    }

    setBookingErrors(errs);
    if (!valid || !selectedDate || !selectedTime || !bookingDoctorId) return;

    setShowConsentModal(true);
  };

  const submitAppointment = async () => {
    try {
      setBookingLoading(true);
      const selectedDoc = doctors.find((d) => d.id === bookingDoctorId);

      const dateFormatted = `${selectedDate!.getFullYear()}-${String(selectedDate!.getMonth() + 1).padStart(2, "0")}-${String(selectedDate!.getDate()).padStart(2, "0")}`;
      const timeFormatted = `${String(selectedTime!.getHours()).padStart(2, "0")}:${String(selectedTime!.getMinutes()).padStart(2, "0")}`;

      const createdAppt = await createAppointment({
        patientId: profile!.id,
        doctorId: bookingDoctorId,
        hospitalId: selectedDoc?.hospitalId || profile!.hospitalId || undefined,
        departmentId: selectedDoc?.departmentId || undefined,
        appointmentDate: dateFormatted,
        appointmentTime: timeFormatted,
        appointmentType: bookingAppointmentType,
        consultationMode: bookingAppointmentType === "ONLINE" ? "VIDEO" : "OPD",
        remarks: bookingReason,
      });

      setShowBookingModal(false);
      setBookingDoctorId("");
      setBookingAppointmentType("ONLINE");
      setSelectedDate(null);
      setSelectedTime(null);
      setBookingReason("");
      setBookingErrors({ doctor: "", date: "", time: "", reason: "" });
      setBookingFormError("");

      // Show confirmation modal with the created appointment details
      setConfirmedAppointment(createdAppt);

      // Refresh the appointments list in the background
      loadData();
    } catch (error: any) {
      console.error(error);
      const data = error?.response?.data;
      if (data?.errors) {
        setBookingErrors((prev) => ({
          ...prev,
          date: data.errors.appointmentDate || prev.date,
          time: data.errors.appointmentTime || prev.time,
          doctor: data.errors.doctorId || prev.doctor,
          reason: data.errors.remarks || prev.reason,
        }));
      } else if (error?.response?.status === 409) {
        const conflictMsg =
          data?.message ||
          "This slot was just booked. Please choose another time.";
        setBookingFormError(conflictMsg);
        setSelectedTime(null);
        Toast.show({
          type: "error",
          text1: "Slot Unavailable",
          text2: conflictMsg,
        });
        if (selectedDate && bookingDoctorId) {
          const dateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;
          getAvailableSlots(bookingDoctorId, dateStr)
            .then(setAvailableSlots)
            .catch(() => {});
        }
      } else {
        let errorMsg =
          data?.message ||
          error.response?.data?.error ||
          error.message ||
          "Failed to schedule appointment.";
        if (
          typeof errorMsg === "string" &&
          errorMsg.includes("<!DOCTYPE html>")
        ) {
          errorMsg = "Internal Server Error. Please check backend logs.";
        }
        setBookingFormError(errorMsg);
      }
    } finally {
      setBookingLoading(false);
    }
  };

  useEffect(() => {
    let isActive = true;
    loadData(isActive);
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (doctorId && doctors.some((doctor) => doctor.id === doctorId)) {
      setBookingDoctorId(doctorId);
      if (appointmentType === "WALK_IN" || appointmentType === "ONLINE") {
        setBookingAppointmentType(appointmentType);
      }
      setShowBookingModal(true);
      router.setParams({ doctorId: "", appointmentType: "" });
    }
  }, [doctorId, appointmentType, doctors]);

  useEffect(() => {
    if (!selectedDate || !bookingDoctorId) {
      setAvailableSlots([]);
      return;
    }
    const dateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;
    const fetchSlots = async (resetSelection = false) => {
      if (resetSelection) setLoadingSlots(true);
      try {
        const slots = await getAvailableSlots(bookingDoctorId, dateStr);
        setAvailableSlots(slots);
        if (resetSelection) setSelectedTime(null);
      } catch (e) {
        console.error("Failed to fetch slots", e);
      } finally {
        if (resetSelection) setLoadingSlots(false);
      }
    };
    fetchSlots(true);
    const poll = setInterval(() => fetchSlots(false), 30000);
    return () => clearInterval(poll);
  }, [selectedDate, bookingDoctorId]);

  const getUpcomingCount = () => {
    return appointments.filter((a) =>
      [
        "CONFIRMED",
        "SCHEDULED",
        "ACTIVE",
        "RESCHEDULED",
        "CHECKED_IN",
      ].includes(a.appointmentStatus || ""),
    ).length;
  };

  const getCompletedCount = () => {
    return appointments.filter((a) => a.appointmentStatus === "COMPLETED")
      .length;
  };

  const groupedAppointments = {
    Upcoming: appointments.filter((a) =>
      [
        "CONFIRMED",
        "SCHEDULED",
        "ACTIVE",
        "RESCHEDULED",
        "CHECKED_IN",
      ].includes(a.appointmentStatus || ""),
    ),
    Pending: appointments.filter((a) => a.appointmentStatus === "PENDING"),
    Completed: appointments.filter((a) => a.appointmentStatus === "COMPLETED"),
    Cancelled: appointments.filter((a) => a.appointmentStatus === "CANCELLED"),
    "No Show": appointments.filter((a) => a.appointmentStatus === "NO_SHOW"),
  };

  // Auto-switch to completed if upcoming is empty on load, but only if we haven't touched it manually
  useEffect(() => {
    if (
      !loading &&
      groupedAppointments.Upcoming.length === 0 &&
      groupedAppointments.Completed.length > 0 &&
      activeTab === "Upcoming"
    ) {
      setActiveTab("Completed");
    }
  }, [loading, appointments]);

  const getDisplayDate = () => {
    if (!selectedDate) return "Select Date";
    return selectedDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getDisplayTime = () => {
    if (!selectedTime) return "Select Time";
    return selectedTime.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#34D399" />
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
        >
          <View style={styles.header}>
            <View
              style={{
                flex: 1,
                minWidth: 0,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                marginRight: 8,
              }}
            >
              <TouchableOpacity
                onPress={() =>
                  router.canGoBack()
                    ? router.back()
                    : router.replace("/select-portal")
                }
                style={styles.iconBtn}
              >
                <Ionicons name="arrow-back" size={18} color="#64748B" />
              </TouchableOpacity>
              <Ionicons name="medical" size={20} color="#0F766E" />
              <Text
                style={styles.portalBadge}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                PATIENT PORTAL
              </Text>
            </View>
            <View
              style={{
                flexDirection: "row",
                gap: 6,
                alignItems: "center",
                flexShrink: 0,
              }}
            >
              <TouchableOpacity
                onPress={() => loadData()}
                style={styles.iconBtn}
              >
                <Ionicons name="refresh" size={18} color="#64748B" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push("/patient/privacy-settings" as any)}
                style={styles.iconBtn}
                accessibilityLabel="Privacy Settings"
              >
                <Ionicons
                  name="shield-checkmark-outline"
                  size={18}
                  color="#64748B"
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push("/patient/notifications")}
                style={styles.iconBtn}
              >
                <Ionicons
                  name="notifications-outline"
                  size={18}
                  color="#64748B"
                />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
                <Ionicons name="log-out-outline" size={16} color="#EF4444" />
                <Text style={styles.logoutText}>Logout</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.profileCard}>
            <View style={styles.profileHeaderRow}>
              <TouchableOpacity
                style={styles.avatarCircle}
                onPress={handleAvatarPress}
                activeOpacity={0.8}
              >
                {profileImage ? (
                  <Image
                    source={{ uri: `data:image/jpeg;base64,${profileImage}` }}
                    style={{ width: 64, height: 64, borderRadius: 32 }}
                  />
                ) : (
                  <Ionicons name="person" size={40} color="#0F766E" />
                )}
                <View
                  style={{
                    position: "absolute",
                    bottom: -2,
                    right: -2,
                    backgroundColor: "#FFFFFF",
                    borderRadius: 12,
                    padding: 4,
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.1,
                    shadowRadius: 2,
                    elevation: 2,
                  }}
                >
                  <Ionicons name="camera" size={14} color="#0F766E" />
                </View>
              </TouchableOpacity>
              <View style={styles.profileInfo}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text style={styles.welcomeTitle}>
                    {profile ? profile.accountName : "Patient"}
                  </Text>
                  <TouchableOpacity
                    onPress={handleEditProfile}
                    style={styles.editProfileLink}
                  >
                    <Ionicons name="pencil" size={14} color="#64748B" />
                  </TouchableOpacity>
                </View>
                <Text style={styles.userEmail}>Patient</Text>
              </View>
            </View>

            {profile && (
              <View style={styles.profileChipsRow}>
                <Pressable
                  onHoverIn={() => setShowFullPatientCode(true)}
                  onHoverOut={() => setShowFullPatientCode(false)}
                  onPress={() => setShowFullPatientCode((prev) => !prev)}
                  style={[
                    styles.profileChip,
                    isCompact && { minWidth: "47%" },
                    { position: "relative", zIndex: showFullPatientCode ? 50 : 1 },
                  ]}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={16}
                    color="#64748B"
                    style={styles.chipIcon}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.chipLabel}>Patient Code</Text>
                    <Text
                      style={[styles.chipValue, { color: "#0F766E" }]}
                      numberOfLines={showFullPatientCode ? undefined : 1}
                      ellipsizeMode="tail"
                    >
                      {profile.patientCode}
                    </Text>
                  </View>
                  {showFullPatientCode && (
                    <View style={styles.patientCodeTooltip}>
                      <Text style={styles.patientCodeTooltipText} selectable>
                        {profile.patientCode}
                      </Text>
                    </View>
                  )}
                </Pressable>
                <View
                  style={[
                    styles.profileChip,
                    isCompact && { minWidth: "47%" },
                  ]}
                >
                  <Ionicons
                    name="water-outline"
                    size={16}
                    color="#EF4444"
                    style={styles.chipIcon}
                  />
                  <View>
                    <Text style={styles.chipLabel}>Blood Group</Text>
                    <Text style={[styles.chipValue, { color: "#EF4444" }]}>
                      {profile.bloodGroup
                        ? profile.bloodGroup
                            .replace("_POSITIVE", "+")
                            .replace("_NEGATIVE", "-")
                        : "—"}
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.profileChip,
                    isCompact && { minWidth: "47%" },
                  ]}
                >
                  <Ionicons
                    name="person-outline"
                    size={16}
                    color="#64748B"
                    style={styles.chipIcon}
                  />
                  <View>
                    <Text style={styles.chipLabel}>Gender</Text>
                    <Text style={[styles.chipValue, { color: "#0284C7" }]}>
                      {profile.gender === "MALE"
                        ? "Male"
                        : profile.gender === "FEMALE"
                          ? "Female"
                          : "Other"}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </View>

          {needsProfile ? (
            <View style={styles.formCard}>
              <Text style={styles.sectionTitle}>
                {isEditing ? "Edit Profile" : "Complete Your Profile"}
              </Text>
              <Text style={[styles.emptyText, { marginBottom: 16 }]}>
                Please fill in your details to proceed.
              </Text>
              <View style={styles.formDivider} />

              <Text style={styles.sectionHeader}>ACCOUNT INFORMATION</Text>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Full Name</Text>
                <View style={[styles.pickerWrapperWithIcon]}>
                  <Ionicons
                    name="person-outline"
                    size={20}
                    color="#64748B"
                    style={styles.pickerLeftIcon}
                  />
                  <TextInput
                    style={[
                      styles.inputWithLeftIcon,
                      { outlineStyle: "none" } as any,
                    ]}
                    placeholder="Enter your full name"
                    placeholderTextColor="#94A3B8"
                    value={fullName}
                    onChangeText={setFullName}
                  />
                </View>
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Email Address</Text>
                <View
                  style={[
                    styles.pickerWrapperWithIcon,
                    { backgroundColor: "#F8FAFC" },
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={20}
                    color="#94A3B8"
                    style={styles.pickerLeftIcon}
                  />
                  <TextInput
                    style={[
                      styles.inputWithLeftIcon,
                      { color: "#94A3B8", outlineStyle: "none" } as any,
                    ]}
                    value={sessionUser?.email || ""}
                    editable={false}
                  />
                </View>
                <Text style={styles.hintText}>
                  Email cannot be changed from this screen.
                </Text>
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Phone Number</Text>
                <View
                  style={[
                    styles.pickerWrapperWithIcon,
                    (sessionUser?.phoneNumber || sessionUser?.phone)
                      ? { backgroundColor: "#F8FAFC" }
                      : null,
                  ]}
                >
                  <Ionicons
                    name="call-outline"
                    size={20}
                    color={
                      sessionUser?.phoneNumber || sessionUser?.phone
                        ? "#94A3B8"
                        : "#64748B"
                    }
                    style={styles.pickerLeftIcon}
                  />
                  <TextInput
                    style={[
                      styles.inputWithLeftIcon,
                      (sessionUser?.phoneNumber || sessionUser?.phone)
                        ? ({ color: "#94A3B8", outlineStyle: "none" } as any)
                        : ({ outlineStyle: "none" } as any),
                    ]}
                    placeholder="Enter 10-digit phone number"
                    placeholderTextColor="#94A3B8"
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={phoneNumber}
                    editable={!(sessionUser?.phoneNumber || sessionUser?.phone)}
                    onChangeText={(text) =>
                      setPhoneNumber(text.replace(/[^0-9]/g, ""))
                    }
                  />
                </View>
                {sessionUser?.phoneNumber || sessionUser?.phone ? (
                  <Text style={styles.hintText}>
                    Phone number cannot be changed from this screen.
                  </Text>
                ) : null}
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Emergency Contact Phone (Optional)</Text>
                <View style={styles.pickerWrapperWithIcon}>
                  <Ionicons
                    name="call-outline"
                    size={20}
                    color="#64748B"
                    style={styles.pickerLeftIcon}
                  />
                  <TextInput
                    style={[
                      styles.inputWithLeftIcon,
                      { outlineStyle: "none" } as any,
                    ]}
                    placeholder="Enter 10-digit emergency phone number"
                    placeholderTextColor="#94A3B8"
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={emergencyContactPhone}
                    onChangeText={(text) =>
                      setEmergencyContactPhone(text.replace(/[^0-9]/g, ""))
                    }
                  />
                </View>
              </View>

              <View
                style={[styles.formDivider, { marginTop: 4, marginBottom: 20 }]}
              />

              <Text style={styles.sectionHeader}>MEDICAL DETAILS</Text>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Blood Group</Text>
                <View style={styles.customDropdownContainer}>
                  <TouchableOpacity
                    style={styles.customDropdownTrigger}
                    onPress={() => {
                      setShowBloodGroupDropdown((prev) => !prev);
                      setShowGenderDropdown(false);
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={styles.customDropdownLeft}>
                      <Ionicons
                        name="water-outline"
                        size={20}
                        color="#64748B"
                        style={styles.pickerLeftIcon}
                      />
                      <Text style={styles.customDropdownText}>
                        {bloodGroup.replace("_", " ").replace(/\b\w/g, (c) =>
                          c.toUpperCase(),
                        ).replace("Positive", "Positive").replace("Negative", "Negative")}
                      </Text>
                    </View>
                    <Ionicons
                      name={showBloodGroupDropdown ? "chevron-up" : "chevron-down"}
                      size={18}
                      color="#334155"
                      style={{ marginRight: 14 }}
                    />
                  </TouchableOpacity>
                  {showBloodGroupDropdown && (
                    <View style={styles.customDropdownList}>
                      {[
                        { label: "O Positive", value: "O_POSITIVE" },
                        { label: "O Negative", value: "O_NEGATIVE" },
                        { label: "A Positive", value: "A_POSITIVE" },
                        { label: "A Negative", value: "A_NEGATIVE" },
                        { label: "B Positive", value: "B_POSITIVE" },
                        { label: "B Negative", value: "B_NEGATIVE" },
                        { label: "AB Positive", value: "AB_POSITIVE" },
                        { label: "AB Negative", value: "AB_NEGATIVE" },
                      ].map((opt) => {
                        const selected = bloodGroup === opt.value;
                        return (
                          <TouchableOpacity
                            key={opt.value}
                            style={[
                              styles.customDropdownItem,
                              selected && styles.customDropdownItemSelected,
                            ]}
                            onPress={() => {
                              setBloodGroup(opt.value);
                              setShowBloodGroupDropdown(false);
                            }}
                            activeOpacity={0.75}
                          >
                            <Text
                              style={[
                                styles.customDropdownItemText,
                                selected && styles.customDropdownItemTextSelected,
                              ]}
                            >
                              {opt.label}
                            </Text>
                            {selected && (
                              <Ionicons
                                name="checkmark"
                                size={16}
                                color="#0D9488"
                              />
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Gender</Text>
                <View style={styles.customDropdownContainer}>
                  <TouchableOpacity
                    style={styles.customDropdownTrigger}
                    onPress={() => {
                      setShowGenderDropdown((prev) => !prev);
                      setShowBloodGroupDropdown(false);
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={styles.customDropdownLeft}>
                      <Ionicons
                        name="person-outline"
                        size={20}
                        color="#64748B"
                        style={styles.pickerLeftIcon}
                      />
                      <Text style={styles.customDropdownText}>
                        {gender === "MALE"
                          ? "Male"
                          : gender === "FEMALE"
                            ? "Female"
                            : "Other"}
                      </Text>
                    </View>
                    <Ionicons
                      name={showGenderDropdown ? "chevron-up" : "chevron-down"}
                      size={18}
                      color="#334155"
                      style={{ marginRight: 14 }}
                    />
                  </TouchableOpacity>
                  {showGenderDropdown && (
                    <View style={styles.customDropdownList}>
                      {[
                        { label: "Male", value: "MALE" },
                        { label: "Female", value: "FEMALE" },
                        { label: "Other", value: "OTHER" },
                      ].map((opt) => {
                        const selected = gender === opt.value;
                        return (
                          <TouchableOpacity
                            key={opt.value}
                            style={[
                              styles.customDropdownItem,
                              selected && styles.customDropdownItemSelected,
                            ]}
                            onPress={() => {
                              setGender(opt.value);
                              setShowGenderDropdown(false);
                            }}
                            activeOpacity={0.75}
                          >
                            <Text
                              style={[
                                styles.customDropdownItemText,
                                selected && styles.customDropdownItemTextSelected,
                              ]}
                            >
                              {opt.label}
                            </Text>
                            {selected && (
                              <Ionicons
                                name="checkmark"
                                size={16}
                                color="#0D9488"
                              />
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              </View>

              <View style={{ marginBottom: 24 }}>
                <Text style={styles.fieldLabel}>Date of Birth</Text>
                {Platform.OS === "web" ? (
                  (() => {
                    const currentYear = new Date().getFullYear();
                    const parts = (dateOfBirth || "").split("-");
                    const selYear = parts[0] && /^\d{4}$/.test(parts[0]) ? parts[0] : "";
                    const selMonth = parts[1] && /^\d{2}$/.test(parts[1]) ? parts[1] : "";
                    const selDay = parts[2] && /^\d{2}$/.test(parts[2]) ? parts[2] : "";

                    const updateDobPart = (
                      part: "YEAR" | "MONTH" | "DAY",
                      val: string,
                    ) => {
                      const y = part === "YEAR" ? val : selYear || String(currentYear - 25);
                      const m = part === "MONTH" ? val : selMonth || "01";
                      const maxDays = new Date(Number(y), Number(m), 0).getDate();
                      let d = part === "DAY" ? val : selDay || "01";
                      if (Number(d) > maxDays) {
                        d = String(maxDays).padStart(2, "0");
                      }
                      setDateOfBirth(`${y}-${m}-${d}`);
                      setDobDropdownPart(null);
                    };

                    const years = Array.from(
                      { length: currentYear - 1920 + 1 },
                      (_, i) => String(currentYear - i),
                    );
                    const months = [
                      { label: "Jan (01)", value: "01" },
                      { label: "Feb (02)", value: "02" },
                      { label: "Mar (03)", value: "03" },
                      { label: "Apr (04)", value: "04" },
                      { label: "May (05)", value: "05" },
                      { label: "Jun (06)", value: "06" },
                      { label: "Jul (07)", value: "07" },
                      { label: "Aug (08)", value: "08" },
                      { label: "Sep (09)", value: "09" },
                      { label: "Oct (10)", value: "10" },
                      { label: "Nov (11)", value: "11" },
                      { label: "Dec (12)", value: "12" },
                    ];
                    const maxDaysInMonth =
                      selYear && selMonth
                        ? new Date(Number(selYear), Number(selMonth), 0).getDate()
                        : 31;
                    const days = Array.from({ length: maxDaysInMonth }, (_, i) =>
                      String(i + 1).padStart(2, "0"),
                    );

                    return (
                      <View>
                        <View style={styles.dobRow}>
                          <TouchableOpacity
                            style={styles.dobCol}
                            onPress={() =>
                              setDobDropdownPart((p) => (p === "YEAR" ? null : "YEAR"))
                            }
                            activeOpacity={0.75}
                          >
                            <Text style={styles.dobColLabel}>Year</Text>
                            <Text style={styles.dobColValue}>
                              {selYear || "YYYY"}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.dobCol}
                            onPress={() =>
                              setDobDropdownPart((p) => (p === "MONTH" ? null : "MONTH"))
                            }
                            activeOpacity={0.75}
                          >
                            <Text style={styles.dobColLabel}>Month</Text>
                            <Text style={styles.dobColValue}>
                              {selMonth || "MM"}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.dobCol}
                            onPress={() =>
                              setDobDropdownPart((p) => (p === "DAY" ? null : "DAY"))
                            }
                            activeOpacity={0.75}
                          >
                            <Text style={styles.dobColLabel}>Day</Text>
                            <Text style={styles.dobColValue}>
                              {selDay || "DD"}
                            </Text>
                          </TouchableOpacity>
                        </View>

                        {dobDropdownPart && (
                          <ScrollView
                            style={styles.dobDropdownList}
                            nestedScrollEnabled
                          >
                            {dobDropdownPart === "YEAR" &&
                              years.map((y) => (
                                <TouchableOpacity
                                  key={y}
                                  style={[
                                    styles.customDropdownItem,
                                    selYear === y && styles.customDropdownItemSelected,
                                  ]}
                                  onPress={() => updateDobPart("YEAR", y)}
                                >
                                  <Text
                                    style={[
                                      styles.customDropdownItemText,
                                      selYear === y &&
                                        styles.customDropdownItemTextSelected,
                                    ]}
                                  >
                                    {y}
                                  </Text>
                                </TouchableOpacity>
                              ))}
                            {dobDropdownPart === "MONTH" &&
                              months.map((m) => (
                                <TouchableOpacity
                                  key={m.value}
                                  style={[
                                    styles.customDropdownItem,
                                    selMonth === m.value &&
                                      styles.customDropdownItemSelected,
                                  ]}
                                  onPress={() => updateDobPart("MONTH", m.value)}
                                >
                                  <Text
                                    style={[
                                      styles.customDropdownItemText,
                                      selMonth === m.value &&
                                        styles.customDropdownItemTextSelected,
                                    ]}
                                  >
                                    {m.label}
                                  </Text>
                                </TouchableOpacity>
                              ))}
                            {dobDropdownPart === "DAY" &&
                              days.map((d) => (
                                <TouchableOpacity
                                  key={d}
                                  style={[
                                    styles.customDropdownItem,
                                    selDay === d && styles.customDropdownItemSelected,
                                  ]}
                                  onPress={() => updateDobPart("DAY", d)}
                                >
                                  <Text
                                    style={[
                                      styles.customDropdownItemText,
                                      selDay === d &&
                                        styles.customDropdownItemTextSelected,
                                    ]}
                                  >
                                    {d}
                                  </Text>
                                </TouchableOpacity>
                              ))}
                          </ScrollView>
                        )}
                      </View>
                    );
                  })()
                ) : (
                  <>
                    <TouchableOpacity
                      style={[styles.pickerWrapperWithIcon]}
                      onPress={() => setShowDobPicker(true)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name="calendar-outline"
                        size={20}
                        color="#64748B"
                        style={styles.pickerLeftIcon}
                      />
                      <View style={styles.mockInputWithLeftIcon}>
                        <Text
                          style={{
                            fontSize: 14,
                            color: dateOfBirth ? "#0F172A" : "#94A3B8",
                          }}
                        >
                          {dateOfBirth || "Select date of birth"}
                        </Text>
                        <Ionicons
                          name="chevron-down"
                          size={16}
                          color="#94A3B8"
                        />
                      </View>
                    </TouchableOpacity>
                    {showDobPicker && (
                      <DateTimePicker
                        value={dobDate || new Date(2000, 0, 1)}
                        mode="date"
                        display="default"
                        maximumDate={new Date()}
                        onChange={(event, date) => {
                          setShowDobPicker(Platform.OS === "ios");
                          if (event.type === "dismissed" || !date) return;
                          setDobDate(date);
                          const y = date.getFullYear();
                          const m = String(date.getMonth() + 1).padStart(
                            2,
                            "0",
                          );
                          const d = String(date.getDate()).padStart(2, "0");
                          setDateOfBirth(`${y}-${m}-${d}`);
                        }}
                      />
                    )}
                  </>
                )}
              </View>

              <TouchableOpacity
                style={[styles.primaryButtonWithIcon, { width: "100%" }]}
                onPress={handleSaveProfile}
              >
                <Ionicons name="save-outline" size={20} color="#FFFFFF" />
                <Text style={styles.primaryButtonWithIconText}>
                  Save Changes
                </Text>
              </TouchableOpacity>

              {isEditing && (
                <>
                  <TouchableOpacity
                    style={[
                      styles.modalCancelBtn,
                      { marginTop: 12, width: "100%" },
                    ]}
                    onPress={() => {
                      setNeedsProfile(false);
                      setIsEditing(false);
                    }}
                  >
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <DeleteProfileButton
                    onDeleted={() => {
                      setNeedsProfile(false);
                      setIsEditing(false);
                    }}
                  />
                </>
              )}
            </View>
          ) : (
            <>
              <View
                style={[
                  styles.statsRow,
                  width < 360 && { flexWrap: "wrap" },
                ]}
              >
                <View
                  style={[
                    styles.statCardNew,
                    width < 360 && { minWidth: "100%" },
                  ]}
                >
                  <View style={styles.statIconRingNew}>
                    <Ionicons
                      name="calendar-outline"
                      size={24}
                      color="#0F766E"
                    />
                  </View>
                  <View style={styles.statTextWrapNew}>
                    <Text style={styles.statNumNew}>{getUpcomingCount()}</Text>
                    <Text style={styles.statLabelMainNew}>Upcoming</Text>
                    <Text style={styles.statLabelSubNew}>Appointments</Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.statCardNew,
                    width < 360 && { minWidth: "100%" },
                  ]}
                >
                  <View style={styles.statIconRingNew}>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={24}
                      color="#0F766E"
                    />
                  </View>
                  <View style={styles.statTextWrapNew}>
                    <Text style={styles.statNumNew}>{getCompletedCount()}</Text>
                    <Text style={styles.statLabelMainNew}>Completed</Text>
                    <Text style={styles.statLabelSubNew}>Appointments</Text>
                  </View>
                </View>
              </View>

              <TouchableOpacity
                style={styles.findDoctorFullBtn}
                onPress={() => router.push("/patient/doctors")}
                activeOpacity={0.85}
              >
                <View style={styles.findDoctorFullIcon}>
                  <Ionicons name="search" size={26} color="#FFFFFF" />
                </View>
                <View style={styles.findDoctorFullText}>
                  <Text style={styles.findDoctorFullTitle}>Find a Doctor</Text>
                  <Text style={styles.findDoctorFullSub}>
                    Search doctors, specialties, hospitals and fees
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
              </TouchableOpacity>

              <View
                style={[
                  styles.secondaryActionRow,
                  isTablet && { flexDirection: "row" },
                ]}
              >
                <TouchableOpacity
                  style={[
                    styles.secondaryActionCard,
                    isTablet && { flex: 1, minWidth: 0, width: undefined },
                  ]}
                  onPress={() => router.push("/patient/medical-records")}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name="document-text-outline"
                    size={24}
                    color="#0F766E"
                    style={{ marginBottom: 6 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.secondaryActionTitle}>
                      Medical Records
                    </Text>
                    <Text style={styles.secondaryActionSub}>
                      View your medical history and reports
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#0F766E" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.secondaryActionCard,
                    isTablet && { flex: 1, minWidth: 0, width: undefined },
                  ]}
                  onPress={() => router.push("/patient/prescriptions")}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name="medical-outline"
                    size={24}
                    color="#0F766E"
                    style={{ marginBottom: 6 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.secondaryActionTitle}>
                      Prescriptions
                    </Text>
                    <Text style={styles.secondaryActionSub}>
                      View your prescriptions and medicines
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#0F766E" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.secondaryActionCard,
                    isTablet && { flex: 1, minWidth: 0, width: undefined },
                  ]}
                  onPress={() => router.push("/patient/billing" as any)}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name="receipt-outline"
                    size={24}
                    color="#0F766E"
                    style={{ marginBottom: 6 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.secondaryActionTitle}>
                      Billing & Payments
                    </Text>
                    <Text style={styles.secondaryActionSub}>
                      View your consultation invoices
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#0F766E" />
                </TouchableOpacity>
              </View>

              <View style={styles.appointmentsContainer}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <Text style={styles.appointmentsTitle}>My Appointments</Text>
                  <TouchableOpacity
                    onPress={() => router.push("/patient/appointments")}
                    style={{ flexDirection: "row", alignItems: "center" }}
                  >
                    <Text
                      style={{
                        color: "#0F766E",
                        fontSize: 14,
                        fontWeight: "600",
                        marginRight: 4,
                      }}
                    >
                      View All
                    </Text>
                    <Ionicons name="arrow-forward" size={16} color="#0F766E" />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={[styles.primaryButtonWithIcon, { width: "100%" }]}
                  onPress={() => router.push("/patient/appointments")}
                >
                  <Ionicons name="calendar-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryButtonWithIconText}>
                    Manage Appointments
                  </Text>
                </TouchableOpacity>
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
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 14,
                  }}
                >
                  <View style={styles.modalHeaderIconBox}>
                    <Ionicons
                      name="calendar-outline"
                      size={24}
                      color="#0F766E"
                    />
                  </View>
                  <View>
                    <Text style={styles.modalTitle}>Book Appointment</Text>
                    <Text style={styles.modalSubtitle}>
                      Schedule a consultation with a doctor.
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setShowBookingModal(false)}
                  style={styles.modalCloseIconBtn}
                >
                  <Ionicons name="close" size={22} color="#0F172A" />
                </TouchableOpacity>
              </View>

              {bookingFormError ? (
                <View style={styles.formErrorContainer}>
                  <Text style={styles.formErrorText}>{bookingFormError}</Text>
                </View>
              ) : null}

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Select Doctor *</Text>
                <View style={styles.pickerWrapperWithIcon}>
                  <Ionicons
                    name="person"
                    size={20}
                    color="#10B981"
                    style={styles.pickerLeftIcon}
                  />
                  <Picker
                    selectedValue={bookingDoctorId}
                    onValueChange={(val: any) => setBookingDoctorId(val)}
                    dropdownIconColor="#64748B"
                    style={styles.pickerWithLeftIcon as any}
                  >
                    <Picker.Item
                      label="-- Select Doctor --"
                      value=""
                      color="#64748B"
                    />
                    {doctors.map((d) => (
                      <Picker.Item
                        key={d.id}
                        label={`Dr. ${d.accountName} (${d.specialization})`}
                        value={d.id}
                        color="#0F172A"
                      />
                    ))}
                  </Picker>
                </View>
                {bookingErrors.doctor ? (
                  <Text style={styles.errorText}>{bookingErrors.doctor}</Text>
                ) : null}
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Appointment Type *</Text>
                <View style={styles.pickerWrapperWithIcon}>
                  <Ionicons
                    name="desktop-outline"
                    size={20}
                    color="#10B981"
                    style={styles.pickerLeftIcon}
                  />
                  <Picker
                    selectedValue={bookingAppointmentType}
                    onValueChange={(val: any) => setBookingAppointmentType(val)}
                    dropdownIconColor="#64748B"
                    style={styles.pickerWithLeftIcon as any}
                  >
                    <Picker.Item
                      label="Online Consultation"
                      value="ONLINE"
                      color="#0F172A"
                    />
                    <Picker.Item
                      label="Walk-in Visit"
                      value="WALK_IN"
                      color="#0F172A"
                    />
                  </Picker>
                </View>
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Appointment Date *</Text>
                {Platform.OS === "web" ? (
                  <View style={styles.pickerWrapperWithIcon}>
                    <Ionicons
                      name="calendar-outline"
                      size={20}
                      color="#10B981"
                      style={styles.pickerLeftIcon}
                    />
                    {React.createElement("input", {
                      type: "date",
                      value: selectedDate
                        ? `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`
                        : "",
                      min: new Date().toISOString().split("T")[0],
                      onChange: (e: any) => {
                        const text = e.target.value;
                        if (text) {
                          const [y, m, day] = text.split("-").map(Number);
                          setSelectedDate(new Date(y, m - 1, day));
                          setBookingErrors({ ...bookingErrors, date: "" });
                        } else {
                          setSelectedDate(null);
                        }
                      },
                      style: {
                        flex: 1,
                        height: "100%",
                        border: "none",
                        outline: "none",
                        backgroundColor: "transparent",
                        fontSize: 14,
                        color: "#0F172A",
                        paddingRight: 12,
                        fontFamily: "inherit",
                      },
                    })}
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.pickerWrapperWithIcon}
                    onPress={() => setShowDatePicker(true)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="calendar-outline"
                      size={20}
                      color="#10B981"
                      style={styles.pickerLeftIcon}
                    />
                    <View style={styles.mockInputWithLeftIcon}>
                      <Text
                        style={{
                          color: selectedDate ? "#0F172A" : "#94A3B8",
                          fontSize: 14,
                        }}
                      >
                        {selectedDate ? getDisplayDate() : "Select date"}
                      </Text>
                      <Ionicons
                        name="calendar-outline"
                        size={20}
                        color="#64748B"
                      />
                    </View>
                  </TouchableOpacity>
                )}
                {bookingErrors.date ? (
                  <Text style={styles.errorText}>{bookingErrors.date}</Text>
                ) : (
                  <Text style={styles.hintText}>
                    Please select an appointment date.
                  </Text>
                )}
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={styles.fieldLabel}>Available Slots *</Text>
                {selectedDate ? (
                  loadingSlots ? (
                    <ActivityIndicator
                      size="small"
                      color="#10B981"
                      style={{ marginTop: 10 }}
                    />
                  ) : availableSlots.length > 0 ? (
                    <ScrollView
                      style={{ maxHeight: 54 }}
                      nestedScrollEnabled
                      showsVerticalScrollIndicator={true}
                    >
                      <View style={styles.slotsGrid}>
                      {availableSlots.map((slotTime) => {
                        const isSelected =
                          selectedTime &&
                          `${String(selectedTime.getHours()).padStart(2, "0")}:${String(selectedTime.getMinutes()).padStart(2, "0")}` ===
                            slotTime.substring(0, 5);
                        return (
                          <TouchableOpacity
                            key={slotTime}
                            style={[
                              styles.slotBtn,
                              isSelected && styles.slotBtnSelected,
                            ]}
                            onPress={() => {
                              const [h, m] = slotTime.split(":");
                              const d = new Date();
                              d.setHours(
                                parseInt(h, 10),
                                parseInt(m, 10),
                                0,
                                0,
                              );
                              setSelectedTime(d);
                              setBookingErrors({ ...bookingErrors, time: "" });
                            }}
                          >
                            <Text
                              style={[
                                styles.slotBtnText,
                                isSelected && styles.slotBtnTextSelected,
                              ]}
                            >
                              {formatApptTime(slotTime)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                      </View>
                    </ScrollView>
                  ) : (
                    <Text style={styles.hintText}>
                      No available slots for the selected date.
                    </Text>
                  )
                ) : (
                  <Text style={styles.hintText}>
                    Please select a date first to view available slots.
                  </Text>
                )}
                {bookingErrors.time ? (
                  <Text style={styles.errorText}>{bookingErrors.time}</Text>
                ) : null}
              </View>

              {showDatePicker && Platform.OS !== "web" && (
                <DateTimePicker
                  value={selectedDate || new Date()}
                  mode="date"
                  display="default"
                  minimumDate={new Date()}
                  onChange={(event, date) => {
                    setShowDatePicker(Platform.OS === "ios");
                    if (event.type === "dismissed" || !date) {
                      return;
                    }
                    setSelectedDate(date);
                    setBookingErrors({ ...bookingErrors, date: "" });
                  }}
                />
              )}

              {showTimePicker && Platform.OS !== "web" && (
                <DateTimePicker
                  value={selectedTime || new Date()}
                  mode="time"
                  is24Hour={false}
                  display="default"
                  onChange={(event, time) => {
                    setShowTimePicker(Platform.OS === "ios");
                    if (event.type === "dismissed" || !time) {
                      return;
                    }
                    setSelectedTime(time);
                    setBookingErrors({ ...bookingErrors, time: "" });
                  }}
                />
              )}

              <View style={{ marginBottom: 24 }}>
                <Text style={styles.fieldLabel}>Reason for Visit *</Text>
                <View style={styles.textAreaWrapperWithIcon}>
                  <Ionicons
                    name="document-text-outline"
                    size={20}
                    color="#10B981"
                    style={styles.textAreaLeftIcon}
                  />
                  <TextInput
                    style={[
                      styles.textAreaWithLeftIcon,
                      { outlineStyle: "none" } as any,
                    ]}
                    placeholder="e.g. Regular Checkup, Fever, Headache, etc."
                    placeholderTextColor="#94A3B8"
                    value={bookingReason}
                    onChangeText={(t) => {
                      setBookingReason(t);
                      setBookingErrors({ ...bookingErrors, reason: "" });
                    }}
                    multiline={true}
                    numberOfLines={4}
                  />
                </View>
                {bookingErrors.reason ? (
                  <Text style={styles.errorText}>{bookingErrors.reason}</Text>
                ) : (
                  <Text style={styles.hintText}>
                    Please enter a reason for the visit.
                  </Text>
                )}
              </View>

              <View style={styles.modalButtonRow}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setShowBookingModal(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalConfirmBtn}
                  onPress={handleCreateAppointment}
                  activeOpacity={0.8}
                >
                  {bookingLoading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={20}
                        color="#FFFFFF"
                      />
                      <Text style={styles.modalConfirmText}>
                        Confirm Booking
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ── Booking Confirmation Modal ── */}
        <Modal
          visible={Boolean(confirmedAppointment)}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setConfirmedAppointment(null)}
        >
          {confirmedAppointment && (
            <View style={styles.modalOverlay}>
              <View style={[styles.modalContainer, { alignItems: "center" }]}>
                <View style={styles.confirmIconRing}>
                  {confirmedAppointment.appointmentType === "ONLINE" ? (
                    <Text style={{ fontSize: 30 }}>🌐</Text>
                  ) : (
                    <Text style={{ fontSize: 30 }}>🏥</Text>
                  )}
                </View>
                <Text style={styles.confirmTitle}>Appointment Confirmed!</Text>
                <Text style={styles.confirmSubtitle}>
                  {confirmedAppointment.appointmentType === "ONLINE"
                    ? "Your online consultation has been scheduled."
                    : "Your walk-in appointment has been scheduled."}
                </Text>

                <View style={styles.confirmCard}>
                  <ConfirmRow
                    label="Appointment #"
                    value={
                      confirmedAppointment.appointmentNumber ||
                      confirmedAppointment.id?.slice(0, 8).toUpperCase()
                    }
                  />
                  <ConfirmRow
                    label="Doctor"
                    value={`Dr. ${confirmedAppointment.doctorName || "—"}`}
                  />
                  <ConfirmRow
                    label="Hospital"
                    value={confirmedAppointment.hospitalName || "—"}
                  />
                  <ConfirmRow
                    label="Department"
                    value={confirmedAppointment.departmentName || "—"}
                  />
                  <ConfirmRow
                    label="Date"
                    value={confirmedAppointment.appointmentDate || "—"}
                  />
                  <ConfirmRow
                    label="Time"
                    value={confirmedAppointment.appointmentTime || "—"}
                  />
                  <ConfirmRow
                    label="Type"
                    value={
                      confirmedAppointment.appointmentType === "ONLINE"
                        ? "🌐 Online Consultation"
                        : "🚶 Walk-in Visit"
                    }
                  />
                  {confirmedAppointment.remarks ? (
                    <ConfirmRow
                      label="Reason"
                      value={confirmedAppointment.remarks}
                    />
                  ) : null}
                </View>

                {confirmedAppointment.appointmentType === "ONLINE" && (
                  <View style={styles.onlineInfoBox}>
                    <Ionicons
                      name="information-circle-outline"
                      size={18}
                      color="#0F766E"
                    />
                    <Text style={styles.onlineInfoText}>
                      Your doctor will connect with you at the scheduled time.
                      Please be available online.
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.confirmDoneBtn}
                  onPress={() => setConfirmedAppointment(null)}
                >
                  <Text style={styles.confirmDoneBtnText}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </Modal>
        <ConsentModal
          visible={showConsentModal}
          type="APPOINTMENT_BOOKING"
          doctorId={bookingDoctorId || undefined}
          title="Appointment Consent"
          description="By proceeding, you consent to sharing your medical history and test results with the selected doctor for the purpose of diagnosis and treatment."
          appointmentDetails={(() => {
            const selectedDoc = doctors.find((d) => d.id === bookingDoctorId);
            return selectedDoc
              ? {
                  doctorName: selectedDoc.accountName || "Unknown",
                  date: selectedDate
                    ? `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`
                    : "",
                  time: selectedTime
                    ? `${String(selectedTime.getHours()).padStart(2, "0")}:${String(selectedTime.getMinutes()).padStart(2, "0")}`
                    : "",
                  type:
                    bookingAppointmentType === "ONLINE"
                      ? "Online Consultation"
                      : "Walk-in Visit",
                  fee: selectedDoc.consultationFee,
                }
              : undefined;
          })()}
          onConsentGranted={() => {
            setShowConsentModal(false);
            submitAppointment();
          }}
          onConsentDeclined={() => setShowConsentModal(false)}
          onClose={() => setShowConsentModal(false)}
        />
        {VIDEO_CONSULTATION_ENABLED && incomingCall ? (
          <IncomingCallBanner
            visible={Boolean(incomingCall)}
            callerName={incomingCall.senderName || "Doctor"}
            callerRole="DOCTOR"
            onAccept={() => {
              setAcceptedCall({
                appointmentId: incomingCall.appointmentId,
                callSessionId: incomingCall.callSessionId,
                participantName: incomingCall.senderName
                  ? `Dr. ${incomingCall.senderName}`
                  : "Doctor",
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
            role="PATIENT"
            participantName={acceptedCall.participantName}
            callSessionId={acceptedCall.callSessionId}
            isCallee={true}
            onClose={() => setAcceptedCall(null)}
          />
        ) : null}
      </LinearGradient>
    </SafeAreaView>
  );
}

function ConfirmRow({ label, value }: { label: string; value?: string }) {
  return (
    <View style={styles.confirmRow}>
      <Text style={styles.confirmLabel}>{label}</Text>
      <Text style={styles.confirmValue}>{value || "—"}</Text>
    </View>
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
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "transparent",
    paddingBottom: 20,
    marginBottom: 0,
  },
  iconBtn: {
    padding: 7,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  portalBadge: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "800",
    color: "#0F766E",
    letterSpacing: 0.3,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.2)",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  logoutText: { fontSize: 12, fontWeight: "700", color: "#EF4444" },

  profileCard: {
    backgroundColor: "#E6F6F1",
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
  },
  profileHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 20,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#A7F3D0",
    justifyContent: "center",
    alignItems: "center",
  },
  profileInfo: { flex: 1 },
  welcomeTitle: { fontSize: 20, fontWeight: "800", color: "#0F172A" },
  userEmail: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
    fontWeight: "500",
  },
  editProfileLink: { padding: 4 },
  profileChipsRow: {
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  profileChip: {
    flex: 1,
    minWidth: 90,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    gap: 8,
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  chipIcon: { opacity: 0.8 },
  chipLabel: { fontSize: 10, color: "#64748B", fontWeight: "600" },
  chipValue: { fontSize: 12, fontWeight: "800" },
  patientCodeTooltip: {
    position: "absolute",
    bottom: "100%",
    left: 0,
    marginBottom: 6,
    backgroundColor: "#0F172A",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 100,
  },
  patientCodeTooltipText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  statsRow: { flexDirection: "row", gap: 16, marginBottom: 20 },
  statCardNew: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  statIconRingNew: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#E6F6F1",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  statTextWrapNew: { flex: 1 },
  statNumNew: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0F766E",
    lineHeight: 28,
  },
  statLabelMainNew: { fontSize: 12, fontWeight: "700", color: "#475569" },
  statLabelSubNew: { fontSize: 10, color: "#94A3B8" },

  findDoctorFullBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#117A65",
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
  },
  findDoctorFullIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  findDoctorFullText: { flex: 1 },
  findDoctorFullTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 2,
  },
  findDoctorFullSub: { color: "rgba(255,255,255,0.85)", fontSize: 12 },

  secondaryActionRow: { flexDirection: "column", gap: 12, marginBottom: 24 },
  secondaryActionCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E6F6F1",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
    gap: 12,
  },
  secondaryActionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1E293B",
    marginBottom: 2,
  },
  secondaryActionSub: { fontSize: 11, color: "#64748B", lineHeight: 14 },

  appointmentsContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 20,
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    marginBottom: 40,
  },
  appointmentsTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 16,
  },

  tabScrollContainerNew: { flexDirection: "row", gap: 0 },
  tabBtnNew: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
    gap: 6,
  },
  tabBtnActiveNew: { borderBottomColor: "#0F766E" },
  tabTextNew: { fontSize: 13, fontWeight: "600", color: "#64748B" },
  tabTextActiveNew: { color: "#0F766E", fontWeight: "800" },
  tabCountPill: {
    backgroundColor: "#F1F5F9",
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  tabCountPillActive: { backgroundColor: "#E6F6F1" },
  tabCountText: { fontSize: 10, fontWeight: "700", color: "#94A3B8" },
  tabCountTextActive: { color: "#0F766E" },
  tabDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    width: "100%",
    marginBottom: 16,
  },

  emptyStateContainer: { alignItems: "center", paddingVertical: 30 },
  emptyIconRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#E6F6F1",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 8,
  },
  emptyStateSub: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    marginBottom: 2,
  },
  emptyStateBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#10B981",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 20,
  },
  emptyStateBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  statBox: { alignItems: "center" },
  statNum: { fontSize: 28, fontWeight: "800", color: "#34D399" },
  statLabel: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
    fontWeight: "600",
  },
  statDivider: { width: 1, height: 32, backgroundColor: "rgba(0, 0, 0, 0.05)" },
  sectionHeaderRow: {
    marginBottom: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  editProfileBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.3)",
  },
  editProfileText: { fontSize: 12, fontWeight: "700", color: "#34D399" },
  emptyCard: {
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  emptyText: { color: "#64748B", fontSize: 14 },
  listContainer: { gap: 14 },
  apptCard: {
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  doctorName: { fontSize: 17, fontWeight: "800", color: "#0F172A" },
  apptStatus: {
    fontSize: 12,
    fontWeight: "800",
    color: "#34D399",
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.3)",
  },
  deptName: { fontSize: 13, color: "#475569", marginBottom: 12 },
  metaRow: { flexDirection: "row", gap: 16, marginTop: 4 },
  dateText: { fontSize: 12, color: "#64748B", fontWeight: "600" },
  timeText: { fontSize: 12, color: "#64748B", fontWeight: "600" },
  cancelApptBtn: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.4)",
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
    backgroundColor: "rgba(239,68,68,0.06)",
  },
  cancelApptBtnText: { color: "#EF4444", fontSize: 13, fontWeight: "700" },
  apptStatusCancelled: {
    color: "#EF4444",
    backgroundColor: "rgba(239,68,68,0.1)",
    borderColor: "rgba(239,68,68,0.3)",
  },
  apptStatusCompleted: {
    color: "#34D399",
    backgroundColor: "rgba(16,185,129,0.1)",
    borderColor: "rgba(52,211,153,0.3)",
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 4,
    marginBottom: 24,
  },
  formTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 6,
  },
  formSubtitle: { fontSize: 14, color: "#64748B", marginBottom: 20 },
  sectionHeader: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F766E",
    marginTop: 12,
    marginBottom: 16,
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  formDivider: { height: 1, backgroundColor: "#E2E8F0", marginVertical: 22 },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
    marginBottom: 8,
    marginLeft: 4,
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    height: 50,
    justifyContent: "center",
  },
  textInput: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    fontSize: 14,
    color: "#0F172A",
    marginBottom: 16,
    fontWeight: "500",
  },
  primaryButtonWithIcon: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#0F766E",
    paddingVertical: 14,
    borderRadius: 12,
  },
  primaryButtonWithIconText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  inlineEditBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(15, 118, 110, 0.3)",
    backgroundColor: "#FFFFFF",
  },
  inlineEditBtnText: { color: "#0F766E", fontSize: 14, fontWeight: "600" },
  cancelBtn: { marginTop: 12, alignItems: "center", paddingVertical: 12 },
  cancelBtnText: { color: "#64748B", fontWeight: "600", fontSize: 15 },
  findDoctorBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#0F766E",
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
    shadowColor: "#0F766E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 5,
  },
  myAppointmentsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  myAppointmentsTitle: { color: "#0F172A", fontSize: 16, fontWeight: "800" },
  myAppointmentsSubtitle: { color: "#64748B", fontSize: 12, marginTop: 3 },
  findDoctorIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  findDoctorTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  findDoctorSubtitle: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 12,
    marginTop: 3,
  },
  bookAppointmentBtn: {
    backgroundColor: "#34D399",
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 20,
    shadowColor: "#34D399",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  bookAppointmentBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    width: "100%",
    maxWidth: 460,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.05)",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 12,
  },
  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  modalHeaderIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#F0FDF4",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCloseIconBtn: { padding: 4, marginTop: 4 },
  modalTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  modalSubtitle: { fontSize: 13, color: "#64748B" },
  pickerWrapperWithIcon: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    height: 50,
  },
  pickerLeftIcon: { paddingHorizontal: 14 },
  customDropdownContainer: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  customDropdownTrigger: {
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  customDropdownLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  customDropdownText: {
    fontSize: 15,
    color: "#0F172A",
    fontWeight: "500",
  },
  customDropdownList: {
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
  },
  customDropdownItem: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  customDropdownItemSelected: {
    backgroundColor: "#F0FDFA",
  },
  customDropdownItemText: {
    fontSize: 14,
    color: "#334155",
    fontWeight: "500",
  },
  customDropdownItemTextSelected: {
    color: "#0D9488",
    fontWeight: "700",
  },
  dobRow: {
    flexDirection: "row",
    gap: 8,
    width: "100%",
  },
  dobCol: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
  },
  dobColLabel: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
    marginBottom: 2,
  },
  dobColValue: {
    fontSize: 14,
    color: "#0F172A",
    fontWeight: "700",
  },
  dobDropdownList: {
    maxHeight: 180,
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  pickerWithLeftIcon: {
    flex: 1,
    color: "#0F172A",
    height: 50,
    borderWidth: 0,
    backgroundColor: "transparent",
  },
  inputWithLeftIcon: {
    flex: 1,
    color: "#0F172A",
    height: 50,
    borderWidth: 0,
    backgroundColor: "transparent",
    fontSize: 14,
  },
  mockInputWithLeftIcon: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingRight: 14,
  },
  textAreaWrapperWithIcon: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    minHeight: 90,
    paddingTop: 12,
  },
  textAreaLeftIcon: { paddingHorizontal: 14, paddingTop: 2 },
  textAreaWithLeftIcon: {
    flex: 1,
    color: "#0F172A",
    minHeight: 76,
    borderWidth: 0,
    backgroundColor: "transparent",
    fontSize: 14,
    textAlignVertical: "top",
    paddingRight: 14,
  },
  hintText: { fontSize: 12, color: "#64748B", marginTop: 6, marginLeft: 4 },
  modalButtonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    marginTop: 10,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelText: { color: "#334155", fontSize: 15, fontWeight: "700" },
  modalConfirmBtn: {
    flex: 2,
    flexDirection: "row",
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#0F766E",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  modalConfirmText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  errorText: { color: "#EF4444", fontSize: 12, marginTop: 4, marginLeft: 4 },
  formErrorContainer: {
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.3)",
  },
  formErrorText: {
    color: "#EF4444",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  remarksText: { fontSize: 12, color: "#64748B", marginTop: 4 },
  typeBadgeOnline: {
    backgroundColor: "#DBEAFE",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  typeBadgeOnlineText: { color: "#1D4ED8", fontSize: 11, fontWeight: "700" },
  typeBadgeWalkin: {
    backgroundColor: "#D1FAE5",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  typeBadgeWalkinText: { color: "#065F46", fontSize: 11, fontWeight: "700" },
  confirmIconRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#CCFBF1",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
    marginTop: 4,
  },
  confirmTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 6,
    textAlign: "center",
  },
  confirmSubtitle: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    marginBottom: 18,
  },
  confirmCard: {
    width: "100%",
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 14,
  },
  confirmRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  confirmLabel: { fontSize: 12, color: "#64748B", fontWeight: "600" },
  confirmValue: {
    fontSize: 13,
    color: "#0F172A",
    fontWeight: "700",
    maxWidth: "60%",
    textAlign: "right",
  },
  onlineInfoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#CCFBF1",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    width: "100%",
  },
  onlineInfoText: {
    flex: 1,
    color: "#0F766E",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
  },
  confirmDoneBtn: {
    width: "100%",
    height: 50,
    borderRadius: 14,
    backgroundColor: "#0F766E",
    justifyContent: "center",
    alignItems: "center",
  },
  confirmDoneBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  headerTitleRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: 8,
  },
  headerProfileInfo: { alignItems: "center", marginTop: 12 },
  patientRoleText: {
    fontSize: 13,
    color: "#64748B",
    fontWeight: "600",
    marginTop: 2,
    marginBottom: 8,
  },
  profileMetaRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
    marginTop: 4,
  },
  actionRow: { flexDirection: "row", gap: 12, marginBottom: 12 },
  actionCardPrimary: {
    flex: 1,
    backgroundColor: "#0F766E",
    borderRadius: 16,
    padding: 14,
    shadowColor: "#0F766E",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  actionCardSecondary: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 1,
  },
  actionIconRing: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  actionIconRingDark: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(15, 118, 110, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  actionTextWrap: { marginBottom: 6 },
  actionCardTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 2,
  },
  actionCardSub: { color: "rgba(255,255,255,0.8)", fontSize: 11 },
  actionCardTitleDark: {
    color: "#0F172A",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 2,
  },
  actionCardSubDark: { color: "#64748B", fontSize: 11 },
  actionArrow: { alignSelf: "flex-end" },
  minorActionRow: { flexDirection: "row", gap: 12, marginBottom: 24 },
  minorActionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "rgba(15, 118, 110, 0.05)",
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(15, 118, 110, 0.15)",
  },
  minorActionText: { color: "#0F766E", fontSize: 12, fontWeight: "700" },
  tabScrollContainer: { paddingHorizontal: 4, gap: 10, paddingVertical: 4 },
  tabBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "transparent",
  },
  tabBtnActive: {
    backgroundColor: "#0F766E",
    borderColor: "#0F766E",
    shadowColor: "#0F766E",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: { color: "#64748B", fontSize: 13, fontWeight: "600" },
  tabTextActive: { color: "#FFFFFF", fontWeight: "700" },
  apptCardNew: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  cardHeaderNew: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  doctorNameNew: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    flex: 1,
    marginRight: 8,
  },
  statusBadgeNew: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusTextNew: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  statusUpcoming: {
    backgroundColor: "rgba(59, 130, 246, 0.1)",
    borderColor: "rgba(59, 130, 246, 0.3)",
    color: "#2563EB",
  },
  statusPending: {
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.3)",
    color: "#D97706",
  },
  deptNameNew: { fontSize: 12, color: "#64748B", marginBottom: 12 },
  apptDetailsGrid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
    flexWrap: "wrap",
  },
  apptDetailItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  apptDetailText: { fontSize: 12, color: "#475569", fontWeight: "600" },
  typeTextOnline: { fontSize: 12, color: "#1D4ED8", fontWeight: "700" },
  typeTextWalkin: { fontSize: 12, color: "#065F46", fontWeight: "700" },
  reasonBox: {
    backgroundColor: "rgba(0,0,0,0.02)",
    padding: 10,
    borderRadius: 8,
    marginTop: 4,
  },
  reasonText: { fontSize: 12, color: "#475569", fontStyle: "italic" },
  cancelApptBtnNew: {
    marginTop: 14,
    backgroundColor: "rgba(239, 68, 68, 0.05)",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.2)",
  },
  cancelApptBtnTextNew: { color: "#EF4444", fontSize: 13, fontWeight: "700" },
  slotsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 8 },
  slotBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
  },
  slotBtnSelected: { borderColor: "#10B981", backgroundColor: "#D1FAE5" },
  slotBtnText: { fontSize: 13, color: "#475569", fontWeight: "600" },
  slotBtnTextSelected: { color: "#065F46", fontWeight: "800" },
});
