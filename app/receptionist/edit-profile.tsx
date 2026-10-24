import React, { useState, useEffect } from "react";
import { SafeAreaView } from 'react-native-safe-area-context';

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
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { LinearGradient } from "expo-linear-gradient";
import Toast from "react-native-toast-message";

import { getUserSession, saveSession, getUserProfilePic, saveUserProfilePic } from "../../src/storage/AuthStorage";
import {
  getReceptionistByAccountId,
  getCurrentReceptionistProfile,
  updateReceptionistProfile,
  updateCurrentReceptionistProfile,
  createReceptionistProfile,
  ReceptionistResponse,
} from "../../src/services/ReceptionistService";
import CustomInput from "../../src/components/inputs/CustomInput";
import CustomDatePicker from "../../src/components/inputs/CustomDatePicker";
import CustomSelect from "../../src/components/inputs/CustomSelect";
import PrimaryButton from "../../src/components/buttons/PrimaryButton";
import ImageCropperModal from "../../src/components/modals/ImageCropperModal";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";

export default function EditProfileScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<ReceptionistResponse | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/receptionist/home");
    }
  };

  // Editable fields
  const [employeeCode, setEmployeeCode] = useState("");
  const [shift, setShift] = useState("MORNING");
  const [joiningDate, setJoiningDate] = useState("");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Profile Image & Cropper state
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [rawSelectedImage, setRawSelectedImage] = useState<string | null>(null);
  const [cropperVisible, setCropperVisible] = useState(false);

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
      Alert.alert("Select Profile Picture", "Upload profile picture on Web.");
    }
  };

  const handleCropComplete = (croppedDataUrl: string) => {
    setProfileImage(croppedDataUrl);
    setCropperVisible(false);
    setRawSelectedImage(null);
    Toast.show({
      type: "success",
      text1: "Crop Applied",
      text2: "Cropped profile photo ready!",
    });
  };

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

      let res: ReceptionistResponse;
      try {
        res = await getCurrentReceptionistProfile();
      } catch (e: any) {
        if (session?.id) {
          res = await getReceptionistByAccountId(session.id);
        } else {
          throw e;
        }
      }

      setProfile(res);
      setProfileMissing(false);
      setEmployeeCode(res.employeeCode || "");
      setShift(res.shift || "MORNING");
      setJoiningDate(res.joiningDate || "");

      const pic = res.profileImage || (res as any)?.profilePic || (session.id ? await getUserProfilePic(session.id) : null);
      if (pic) {
        setProfileImage(pic);
      }
    } catch (err: any) {
      if (err?.response?.status === 404) {
        setProfileMissing(true);
        Toast.show({
          type: "error",
          text1: "Profile Not Found",
          text2: "No receptionist profile exists. Redirecting to home...",
        });
        setTimeout(() => {
          router.replace("/receptionist/home" as any);
        }, 1500);
      } else {
        Toast.show({
          type: "error",
          text1: "Fetch Failed",
          text2: err?.response?.data?.message || err?.message || "Could not load receptionist profile.",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    const newErrors: Record<string, string> = {};

    if (!employeeCode.trim()) {
      newErrors.employeeCode = "Employee Code is required.";
    }
    if (!shift) {
      newErrors.shift = "Shift selection is required.";
    }
    if (!joiningDate || !joiningDate.trim()) {
      newErrors.joiningDate = "Joining Date is required.";
    }

    setFormErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      Toast.show({ type: "error", text1: "Validation Error", text2: "Please fill in all required fields." });
      return;
    }

    try {
      setSaving(true);
      const session = await getUserSession();
      const accountId = profile?.accountId || session?.id || session?.userId;
      if (!accountId) {
        throw new Error("Authenticated user ID missing. Please log in again.");
      }

      let dateFormatted = joiningDate.trim();
      if (dateFormatted.includes("-")) {
        const parts = dateFormatted.split("-");
        if (parts.length === 3) {
          dateFormatted = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
        }
      }

      if (profileImage) {
        await saveUserProfilePic(accountId, profileImage);
        if (session?.token) {
          await saveSession(session.token, { ...session, profileImage });
        }
      }

      const updatedPayload = {
        ...(profile || {}),
        accountId,
        hospitalId: profile?.hospitalId,
        departmentId: profile?.departmentId,
        employeeCode: employeeCode.trim(),
        shift,
        joiningDate: dateFormatted || profile?.joiningDate,
        profileImage: profileImage || profile?.profileImage || "",
      };

      let updatedRes: ReceptionistResponse;
      try {
        updatedRes = await updateCurrentReceptionistProfile(updatedPayload);
      } catch (meErr) {
        if (profile?.id) {
          updatedRes = await updateReceptionistProfile(profile.id, updatedPayload);
        } else if (profile?.hospitalId && profile?.departmentId) {
          updatedRes = await createReceptionistProfile(updatedPayload);
        } else {
          throw meErr;
        }
      }

      if (updatedRes) {
        setProfile(updatedRes);
      }

      Toast.show({
        type: "success",
        text1: "Profile Updated Successfully! 🎉",
        text2: "Your profile details have been updated.",
      });

      if (Platform.OS !== "web") {
        Alert.alert("Success", "Profile updated successfully!");
      }

      setTimeout(() => {
        handleGoBack();
      }, 1200);
    } catch (err: any) {
      let errorMsg = err?.response?.data?.message || err?.message || "Could not update profile. Please try again.";
      if (err?.response?.data?.errors && typeof err.response.data.errors === "object") {
        const details = Object.values(err.response.data.errors).join(", ");
        if (details) errorMsg = details;
      }
      
      Toast.show({
        type: "error",
        text1: "Profile Update Failed ❌",
        text2: errorMsg,
      });

      if (Platform.OS !== "web") {
        Alert.alert("Error", errorMsg);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <LoadingIndicator
        message="Loading Receptionist Profile..."
        color="#0284C7"
        fullScreen
        variant="all"
      />
    );
  }

  if (profileMissing) {
    return (
      <View style={styles.loadingContainer}>
        <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
        <Text style={[styles.loadingText, { color: "#EF4444", fontSize: 16, marginTop: 16 }]}>
          No receptionist profile found
        </Text>
        <Text style={[styles.loadingText, { color: "#64748B", marginTop: 8 }]}>
          Redirecting to home...
        </Text>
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
        style={styles.gradient}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Header Bar */}
          <View style={styles.headerBar}>
            <TouchableOpacity onPress={handleGoBack} style={styles.backBtn} activeOpacity={0.8}>
              <Ionicons name="arrow-back" size={20} color="#64748B" />
              <Text style={styles.backText}>Back</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Edit Receptionist Profile</Text>
            <View style={{ width: 60 }} />
          </View>

          {/* Profile Main Card */}
          <View style={styles.card}>
            {/* User Info Header */}
            <View style={styles.userInfoHeader}>
              <TouchableOpacity style={styles.avatarCircle} onPress={handlePickImage} activeOpacity={0.8}>
                {profileImage || (profile as any)?.profileImage ? (
                  <Image source={{ uri: profileImage || (profile as any)?.profileImage }} style={styles.avatarImg} />
                ) : (
                  <Ionicons name="person" size={32} color="#8B5CF6" />
                )}
                <View style={styles.cameraBadge}>
                  <Ionicons name="camera" size={12} color="#FFFFFF" />
                </View>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.userName}>{profile?.accountName || "Receptionist"}</Text>
                <Text style={styles.userSub}>{profile?.hospitalName || "Hospital Desk"}</Text>
                <View style={styles.deptBadge}>
                  <Ionicons name="grid-outline" size={12} color="#7C3AED" />
                  <Text style={styles.deptBadgeText}>{profile?.departmentName || "General"}</Text>
                </View>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Readonly Info Banner */}
            <View style={styles.infoBanner}>
              <Ionicons name="information-circle-outline" size={18} color="#0284C7" />
              <Text style={styles.infoBannerText}>
                Hospital & Department assignments are managed by System Administration.
              </Text>
            </View>

            {/* Form Fields */}
            <View style={styles.formGroup}>
              <CustomInput
                label="Employee Code *"
                placeholder="e.g. REC-101"
                value={employeeCode}
                onChangeText={(t) => {
                  setEmployeeCode(t);
                  if (formErrors.employeeCode) setFormErrors((prev) => ({ ...prev, employeeCode: "" }));
                }}
                error={formErrors.employeeCode}
                maxLength={20}
                darkTheme={true}
              />
            </View>

            <CustomSelect
              label="Shift Schedule *"
              value={shift}
              onValueChange={(s) => {
                setShift(s);
                if (formErrors.shift) setFormErrors((prev) => ({ ...prev, shift: "" }));
              }}
              error={formErrors.shift}
              options={[
                { label: "Morning Shift", value: "MORNING" },
                { label: "Afternoon Shift", value: "AFTERNOON" },
                { label: "Night Shift", value: "NIGHT" },
              ]}
            />

            <View style={styles.formGroup}>
              <CustomDatePicker
                label="Joining Date *"
                value={joiningDate}
                onChange={(d) => {
                  setJoiningDate(d);
                  if (formErrors.joiningDate) setFormErrors((prev) => ({ ...prev, joiningDate: "" }));
                }}
                error={formErrors.joiningDate}
                maximumDate={new Date()}
              />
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
                style={{ flex: 1, backgroundColor: "#8B5CF6" }}
              />
            </View>
          </View>
        </ScrollView>
      </LinearGradient>
      <Toast />

      <ImageCropperModal
        visible={cropperVisible}
        imageUri={rawSelectedImage}
        onCancel={() => {
          setCropperVisible(false);
          setRawSelectedImage(null);
        }}
        onCropComplete={handleCropComplete}
      />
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
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.05)",
  },
  backText: { fontSize: 14, color: "#64748B", fontWeight: "600" },
  headerTitle: { fontSize: 18, fontWeight: "800", color: "#0F172A" },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.3)",
  },
  userInfoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 16,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#F3E8FF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#DDD6FE",
    position: "relative",
  },
  avatarImg: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  cameraBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    backgroundColor: "#7C3AED",
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  userName: { fontSize: 20, fontWeight: "800", color: "#0F172A" },
  userSub: { fontSize: 13, color: "#64748B", marginTop: 2 },
  deptBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    backgroundColor: "#F3E8FF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 6,
  },
  deptBadgeText: { fontSize: 12, color: "#7C3AED", fontWeight: "700" },
  divider: { height: 1, backgroundColor: "#E2E8F0", marginVertical: 16 },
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
  formGroup: { marginBottom: 18 },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: "#334155", marginBottom: 6 },
  pickerWrapper: {
    width: "100%",
    maxWidth: "100%",
    minHeight: 50,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    overflow: "hidden",
    justifyContent: "center",
  },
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
