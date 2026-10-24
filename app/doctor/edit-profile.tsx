import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  Image,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Toast from "react-native-toast-message";

import { getUserSession, setUserSession } from "../../src/storage/AuthStorage";
import {
  getDoctorByAccountId,
  updateDoctorProfile,
  DoctorResponse,
  DoctorService,
  DoctorAffiliation,
} from "../../src/services/DoctorService";
import CustomInput from "../../src/components/inputs/CustomInput";
import PrimaryButton from "../../src/components/buttons/PrimaryButton";
import ImageCropperModal from "../../src/components/modals/ImageCropperModal";
import RequestHospitalAccessModal from "../../src/components/modals/RequestHospitalAccessModal";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";

const AVATAR_PRESETS = [
  "https://img.freepik.com/free-photo/doctor-offering-medical-teleconsultation_23-2149329007.jpg",
  "https://img.freepik.com/free-photo/view-professional-doctor-work_23-2150165727.jpg",
  "https://img.freepik.com/free-photo/young-female-doctor-with-stethoscope-working_23-2148827821.jpg",
  "https://img.freepik.com/free-photo/portrait-mature-male-doctor-hospital_23-2149175317.jpg",
];

export default function DoctorEditProfileScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<DoctorResponse | null>(null);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/doctor/home");
    }
  };

  // Editable fields
  const [specialization, setSpecialization] = useState("");
  const [qualification, setQualification] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [experience, setExperience] = useState("");
  const [consultationFee, setConsultationFee] = useState("");

  // Final processed cropped profile image
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Affiliations state
  const [affiliations, setAffiliations] = useState<DoctorAffiliation[]>([]);
  const [switchingAffiliationId, setSwitchingAffiliationId] = useState<string | null>(null);
  const [showRequestAffiliationModal, setShowRequestAffiliationModal] = useState(false);

  const handleSwitchActiveDuty = async (targetHospitalId: string, affId: string) => {
    try {
      setSwitchingAffiliationId(affId);
      await DoctorService.switchActiveHospital(targetHospitalId, profile?.id);
      Toast.show({
        type: "success",
        text1: "Duty Location Updated",
        text2: "Active duty hospital switched successfully.",
      });
      // Refresh affiliations list
      if (profile?.id) {
        const affs = await DoctorService.getMyAffiliations(profile.id);
        setAffiliations(affs || []);
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Switch Failed",
        text2: err?.response?.data?.message || "Could not switch active duty location",
      });
    } finally {
      setSwitchingAffiliationId(null);
    }
  };

  // Cropper Modal state
  const [cropperVisible, setCropperVisible] = useState(false);
  const [rawSelectedImage, setRawSelectedImage] = useState<string | null>(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const session = await getUserSession();
      if (!session?.id) {
        Toast.show({ type: "error", text1: "Error", text2: "Session expired. Please log in again." });
        router.replace("/login");
        return;
      }

      const res = await getDoctorByAccountId(session.id);
      setProfile(res);
      setSpecialization(res.specialization || "");
      setQualification(res.qualification || "");
      setLicenseNumber(res.licenseNumber || "");
      setExperience(res.experience !== undefined ? String(res.experience) : "");
      setConsultationFee(res.consultationFee !== undefined ? String(res.consultationFee) : "");
      if (res.profileImage) {
        setProfileImage(res.profileImage);
      } else if (session.profileImage) {
        setProfileImage(session.profileImage);
      }

      // Fetch affiliations
      try {
        const affs = await DoctorService.getMyAffiliations(res.id);
        setAffiliations(affs || []);
      } catch {
        setAffiliations([]);
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Fetch Failed",
        text2: err?.response?.data?.message || err?.message || "Could not load doctor profile.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePickImage = () => {
    if (Platform.OS === "web") {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.onchange = (e: any) => {
        const file = e.target?.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            if (event.target?.result) {
              setRawSelectedImage(event.target.result as string);
              setCropperVisible(true);
            }
          };
          reader.readAsDataURL(file);
        }
      };
      input.click();
    } else {
      Alert.alert(
        "Select Profile Picture",
        "Choose an avatar preset or upload on Web.",
        [
          { text: "Preset 1", onPress: () => selectPreset(AVATAR_PRESETS[0]) },
          { text: "Preset 2", onPress: () => selectPreset(AVATAR_PRESETS[1]) },
          { text: "Cancel", style: "cancel" },
        ]
      );
    }
  };

  const selectPreset = (url: string) => {
    setRawSelectedImage(url);
    setCropperVisible(true);
  };

  const handleCropComplete = (croppedDataUrl: string) => {
    setProfileImage(croppedDataUrl);
    setCropperVisible(false);
    setRawSelectedImage(null);
    Toast.show({
      type: "success",
      text1: "Crop Applied",
      text2: "Cropped profile photo ready for saving!",
    });
  };

  const handleSave = async () => {
    const newErrors: Record<string, string> = {};

    if (!specialization.trim()) {
      newErrors.specialization = "Specialization is required.";
    }
    if (!qualification.trim()) {
      newErrors.qualification = "Qualification is required.";
    }
    if (!licenseNumber.trim()) {
      newErrors.licenseNumber = "Medical license number is required.";
    }

    setFormErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      Toast.show({ type: "error", text1: "Validation Error", text2: "Please fill in all required fields marked in red." });
      return;
    }
    if (!profile?.id) return;

    try {
      setSaving(true);
      const session = await getUserSession();
      const accountId = profile.accountId || session?.id || session?.userId;
      if (!accountId) {
        throw new Error("Authenticated user ID missing. Please log in again.");
      }

      const updatedData = {
        accountId,
        hospitalId: profile.hospitalId,
        departmentId: profile.departmentId,
        specialization: specialization.trim(),
        qualification: qualification.trim(),
        licenseNumber: licenseNumber.trim(),
        experience: experience ? parseInt(experience, 10) : 0,
        consultationFee: consultationFee ? parseFloat(consultationFee) : 0,
        profileImage: profileImage || "",
      };

      await updateDoctorProfile(profile.id, updatedData);

      if (session) {
        await setUserSession({
          ...session,
          profileImage: profileImage || session.profileImage,
        });
      }

      Toast.show({
        type: "success",
        text1: "Profile Saved",
        text2: "Your doctor profile details & avatar were updated successfully!",
      });

      setTimeout(() => {
        handleGoBack();
      }, 1000);
    } catch (err: any) {
      let errorMsg = err?.response?.data?.message || err?.message || "Could not update profile.";
      if (err?.response?.data?.errors && typeof err.response.data.errors === "object") {
        const details = Object.values(err.response.data.errors).join(", ");
        if (details) errorMsg = details;
      }
      Toast.show({
        type: "error",
        text1: "Update Failed",
        text2: errorMsg,
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <LoadingIndicator
        message="Loading Doctor Profile..."
        color="#0284C7"
        fullScreen={true}
        variant="all"
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
      <LinearGradient
        colors={["#F8FAFC", "#F0F9FF", "#E0F2FE"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Header Bar */}
          <View style={styles.headerBar}>
            <TouchableOpacity onPress={handleGoBack} style={styles.backBtn} activeOpacity={0.8}>
              <Ionicons name="arrow-back" size={20} color="#0369A1" />
              <Text style={styles.backText}>Back</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Edit Doctor Profile</Text>
            <View style={{ width: 60 }} />
          </View>

          {/* Profile Card */}
          <View style={styles.card}>
            {/* CIRCULAR PROFILE IMAGE SECTION */}
            <View style={styles.avatarSection}>
              {/* Strictly Masked Circle Container */}
              <View style={styles.circularAvatarMask}>
                {profileImage ? (
                  <Image source={{ uri: profileImage }} style={styles.avatarImage} resizeMode="cover" />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Ionicons name="medical" size={48} color="#0284C7" />
                  </View>
                )}
              </View>

              {/* Edit Image Camera Overlay Badge */}
              <TouchableOpacity style={styles.cameraBadge} onPress={handlePickImage} activeOpacity={0.85}>
                <Ionicons name="camera" size={18} color="#FFFFFF" />
              </TouchableOpacity>

              <Text style={styles.doctorName}>{profile?.accountName || "Dr. Medical Specialist"}</Text>
              <Text style={styles.doctorSub}>{profile?.hospitalName || "HealthNexus Hospital"}</Text>

              <View style={styles.badgeRow}>
                <View style={styles.deptBadge}>
                  <Ionicons name="git-network-outline" size={12} color="#0369A1" />
                  <Text style={styles.deptBadgeText}>{profile?.departmentName || "General Medicine"}</Text>
                </View>
                {profile?.verificationStatus && (
                  <View
                    style={[
                      styles.statusBadge,
                      profile.verificationStatus === "APPROVED"
                        ? styles.statusApproved
                        : styles.statusPending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        profile.verificationStatus === "APPROVED"
                          ? styles.statusApprovedText
                          : styles.statusPendingText,
                      ]}
                    >
                      ✓ {profile.verificationStatus}
                    </Text>
                  </View>
                )}
              </View>

              {/* Action buttons for Image Upload / Preset Pick */}
              <View style={styles.photoActionRow}>
                <TouchableOpacity style={styles.photoBtn} onPress={handlePickImage} activeOpacity={0.8}>
                  <Ionicons name="image-outline" size={16} color="#0284C7" />
                  <Text style={styles.photoBtnText}>Upload & Crop Photo</Text>
                </TouchableOpacity>

                {profileImage && (
                  <TouchableOpacity
                    style={styles.photoBtnDanger}
                    onPress={() => setProfileImage(null)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                  </TouchableOpacity>
                )}
              </View>

              {/* PRESET AVATARS SELECTOR */}
              <View style={styles.presetSection}>
                <Text style={styles.presetTitle}>Or Choose Avatar Preset:</Text>
                <View style={styles.presetRow}>
                  {AVATAR_PRESETS.map((presetUrl, idx) => (
                    <TouchableOpacity
                      key={idx}
                      onPress={() => selectPreset(presetUrl)}
                      style={[
                        styles.presetCircle,
                        profileImage === presetUrl && styles.presetCircleSelected,
                      ]}
                      activeOpacity={0.8}
                    >
                      <Image source={{ uri: presetUrl }} style={styles.presetImg} />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Readonly Info Banner */}
            <View style={styles.infoBanner}>
              <Ionicons name="information-circle-outline" size={18} color="#0284C7" />
              <Text style={styles.infoBannerText}>
                Hospital and Department assignments are verified and managed by HealthNexus Administration.
              </Text>
            </View>

            {/* Hospital & Department Info */}
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Assigned Hospital</Text>
              <View style={styles.readOnlyField}>
                <Ionicons name="business-outline" size={18} color="#0284C7" />
                <Text style={styles.readOnlyText} numberOfLines={1}>
                  {profile?.hospitalName || "Not assigned"}
                </Text>
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Assigned Department</Text>
              <View style={styles.readOnlyField}>
                <Ionicons name="git-network-outline" size={18} color="#0284C7" />
                <Text style={styles.readOnlyText} numberOfLines={1}>
                  {profile?.departmentName || "Not assigned"}
                </Text>
              </View>
            </View>

            {/* Form Fields */}
            <View style={styles.formGroup}>
              <CustomInput
                label="Specialization *"
                placeholder="e.g. Cardiology / General Medicine"
                value={specialization}
                onChangeText={(t) => {
                  setSpecialization(t);
                  if (formErrors.specialization) setFormErrors((prev) => ({ ...prev, specialization: "" }));
                }}
                error={formErrors.specialization}
                maxLength={60}
                darkTheme={true}
              />
            </View>

            <View style={styles.formGroup}>
              <CustomInput
                label="Qualification *"
                placeholder="e.g. MBBS, MD (Medicine)"
                value={qualification}
                onChangeText={(t) => {
                  setQualification(t);
                  if (formErrors.qualification) setFormErrors((prev) => ({ ...prev, qualification: "" }));
                }}
                error={formErrors.qualification}
                maxLength={80}
                darkTheme={true}
              />
            </View>

            <View style={styles.formGroup}>
              <CustomInput
                label="Medical License Number *"
                placeholder="e.g. MCI-2024-8991"
                value={licenseNumber}
                onChangeText={(t) => {
                  setLicenseNumber(t);
                  if (formErrors.licenseNumber) setFormErrors((prev) => ({ ...prev, licenseNumber: "" }));
                }}
                error={formErrors.licenseNumber}
                maxLength={40}
                darkTheme={true}
              />
            </View>

            <View style={styles.rowTwo}>
              <View style={{ flex: 1 }}>
                <CustomInput
                  label="Experience (Years)"
                  placeholder="e.g. 8"
                  value={experience}
                  onChangeText={setExperience}
                  keyboardType="numeric"
                  maxLength={3}
                  darkTheme={true}
                />
              </View>
              <View style={{ flex: 1 }}>
                <CustomInput
                  label="Consultation Fee (₹)"
                  placeholder="e.g. 500"
                  value={consultationFee}
                  onChangeText={setConsultationFee}
                  keyboardType="numeric"
                  maxLength={6}
                  darkTheme={true}
                />
              </View>
            </View>

            {/* Hospital Affiliations & Active Duty Section */}
            <View style={{ marginTop: 20, marginBottom: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <Text style={{ fontSize: 15, fontWeight: "700", color: "#0F172A" }}>
                  🏥 My Hospital Affiliations & Active Duty
                </Text>
                <TouchableOpacity
                  onPress={() => setShowRequestAffiliationModal(true)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    backgroundColor: "#E0F2FE",
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 8,
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="add-circle-outline" size={15} color="#0284C7" />
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#0284C7" }}>
                    Request Facility
                  </Text>
                </TouchableOpacity>
              </View>

              {affiliations.length === 0 ? (
                <View style={{ backgroundColor: "#F8FAFC", borderRadius: 12, padding: 16, borderWidth: 1, borderColor: "#E2E8F0", alignItems: "center" }}>
                  <Ionicons name="business-outline" size={24} color="#94A3B8" />
                  <Text style={{ fontSize: 13, color: "#64748B", marginTop: 6, textAlign: "center" }}>
                    No multi-hospital affiliations assigned yet. Your primary facility is {profile?.hospitalName || "assigned by Admin"}.
                  </Text>
                </View>
              ) : (
                affiliations.map((aff) => {
                  const isCurrentActive = aff.activeDuty;
                  const isSwitching = switchingAffiliationId === aff.id;

                  return (
                    <View
                      key={aff.id}
                      style={{
                        backgroundColor: isCurrentActive ? "#F0FDF4" : "#FFFFFF",
                        borderWidth: 1.5,
                        borderColor: isCurrentActive ? "#86EFAC" : "#E2E8F0",
                        borderRadius: 14,
                        padding: 14,
                        marginBottom: 10,
                        shadowColor: "#000",
                        shadowOpacity: 0.03,
                        shadowRadius: 4,
                        elevation: 1,
                      }}
                    >
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={{ fontSize: 14, fontWeight: "700", color: "#0F172A" }}>
                            {aff.hospitalName || "Hospital"}
                          </Text>
                          <Text style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>
                            Dept: {aff.departmentName || "General"}
                          </Text>
                          {aff.hospitalCity ? (
                            <Text style={{ fontSize: 11, color: "#94A3B8", marginTop: 1 }}>
                              📍 {aff.hospitalCity}
                            </Text>
                          ) : null}
                        </View>

                        <View style={{ alignItems: "flex-end" }}>
                          {isCurrentActive ? (
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#DCFCE7", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }}>
                              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#16A34A" }} />
                              <Text style={{ fontSize: 11, fontWeight: "700", color: "#15803D" }}>ACTIVE ON DUTY</Text>
                            </View>
                          ) : (
                            <TouchableOpacity
                              onPress={() => handleSwitchActiveDuty(aff.hospitalId, aff.id)}
                              disabled={isSwitching}
                              style={{
                                backgroundColor: "#0284C7",
                                paddingHorizontal: 12,
                                paddingVertical: 6,
                                borderRadius: 8,
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 4,
                              }}
                            >
                              {isSwitching ? (
                                <ActivityIndicator size="small" color="#FFF" />
                              ) : (
                                <>
                                  <Ionicons name="swap-horizontal" size={13} color="#FFF" />
                                  <Text style={{ fontSize: 12, fontWeight: "600", color: "#FFF" }}>Set Active</Text>
                                </>
                              )}
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            {/* Action Buttons */}
            <View style={styles.buttonRow}>
              <TouchableOpacity onPress={handleGoBack} style={styles.cancelBtn} activeOpacity={0.8}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <PrimaryButton
                title="Save Profile"
                onPress={handleSave}
                loading={saving}
                style={{ flex: 1, backgroundColor: "#0284C7" }}
              />
            </View>
          </View>
        </ScrollView>
      </LinearGradient>

      {/* Real Canvas Image Cropper Modal */}
      <ImageCropperModal
        visible={cropperVisible}
        imageUri={rawSelectedImage}
        onCancel={() => {
          setCropperVisible(false);
          setRawSelectedImage(null);
        }}
        onCropComplete={handleCropComplete}
      />

      {/* Request Hospital & Department Access Modal */}
      <RequestHospitalAccessModal
        visible={showRequestAffiliationModal}
        onClose={() => setShowRequestAffiliationModal(false)}
        onSubmitted={() => {
          fetchProfile();
          if (profile?.id) {
            DoctorService.getMyAffiliations(profile.id).then((affs) =>
              setAffiliations(affs || [])
            );
          }
        }}
        currentHospitalId={profile?.hospitalId}
      />

      <Toast />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  gradient: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F8FAFC" },
  loadingText: { marginTop: 12, color: "#64748B", fontSize: 14, fontWeight: "600" },
  scrollContent: { padding: 22, maxWidth: 640, alignSelf: "center", width: "100%" },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.05)",
  },
  backText: { fontSize: 14, color: "#0369A1", fontWeight: "600" },
  headerTitle: { fontSize: 18, fontWeight: "800", color: "#0F172A" },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.3)",
    shadowColor: "#0284C7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  avatarSection: {
    alignItems: "center",
    marginBottom: 10,
  },
  circularAvatarMask: {
    width: 130,
    height: 130,
    borderRadius: 65,
    overflow: "hidden",
    backgroundColor: "#E0F2FE",
    borderWidth: 3,
    borderColor: "#0284C7",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImage: {
    width: 130,
    height: 130,
    borderRadius: 65,
  },
  avatarPlaceholder: {
    width: 130,
    height: 130,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F0F9FF",
  },
  cameraBadge: {
    position: "relative",
    marginTop: -32,
    marginRight: -70,
    backgroundColor: "#0284C7",
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    elevation: 4,
  },
  doctorName: { fontSize: 22, fontWeight: "800", color: "#0F172A", marginTop: 14 },
  doctorSub: { fontSize: 14, color: "#64748B", marginTop: 2 },
  badgeRow: { flexDirection: "row", gap: 8, marginTop: 8, alignItems: "center" },
  deptBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#E0F2FE",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  deptBadgeText: { fontSize: 12, color: "#0369A1", fontWeight: "700" },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusApproved: { backgroundColor: "#DCFCE7" },
  statusPending: { backgroundColor: "#FEF3C7" },
  statusBadgeText: { fontSize: 12, fontWeight: "700" },
  statusApprovedText: { color: "#166534" },
  statusPendingText: { color: "#92400E" },

  photoActionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
    alignItems: "center",
  },
  photoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#E0F2FE",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  photoBtnText: { color: "#0284C7", fontSize: 13, fontWeight: "700" },
  photoBtnDanger: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },

  presetSection: { marginTop: 14, alignItems: "center" },
  presetTitle: { fontSize: 12, color: "#64748B", fontWeight: "600", marginBottom: 8 },
  presetRow: { flexDirection: "row", gap: 10 },
  presetCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#CBD5E1",
  },
  presetCircleSelected: { borderColor: "#0284C7", borderWidth: 3 },
  presetImg: { width: "100%", height: "100%" },

  divider: { height: 1, backgroundColor: "#E2E8F0", marginVertical: 18 },
  infoBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F0F9FF",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#BAE6FD",
    marginBottom: 20,
  },
  infoBannerText: { flex: 1, fontSize: 12, color: "#0369A1", fontWeight: "500", lineHeight: 16 },
  fieldLabel: { fontSize: 13, fontWeight: "700", color: "#334155", marginBottom: 6 },
  readOnlyField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  readOnlyText: { fontSize: 14, color: "#0F172A", fontWeight: "600", flex: 1 },
  formGroup: { marginBottom: 18 },
  rowTwo: { flexDirection: "row", gap: 12, marginBottom: 18 },

  buttonRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  cancelBtnText: { color: "#475569", fontSize: 15, fontWeight: "700" },
});
