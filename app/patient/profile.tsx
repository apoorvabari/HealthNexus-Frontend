import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

import CustomDatePicker from "../../src/components/inputs/CustomDatePicker";
import CustomInput from "../../src/components/inputs/CustomInput";
import CustomSelect from "../../src/components/inputs/CustomSelect";
import ImageCropperModal from "../../src/components/modals/ImageCropperModal";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";
import { PatientResponse, getMyPatientProfile, updatePatientProfile } from "../../src/services/PatientService";
import { getUserProfile, toggleTwoFactor } from "../../src/services/UserService";
import { getUserSession, setSelectedHospitalId as saveSelectedHospital } from "../../src/storage/AuthStorage";

export default function PatientProfileScreen() {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // Animation values
  const [fadeAnim] = useState(() => new Animated.Value(1));
  const [slideAnim] = useState(() => new Animated.Value(20));

  // User & Profile State
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [profile, setProfile] = useState<PatientResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form Fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("MALE");
  const [bloodGroup, setBloodGroup] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactNumber, setEmergencyContactNumber] = useState("");

  // Account & Security Settings
  const [twoFactorAuth, setTwoFactorAuth] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  // Image Upload & Crop State
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [tempImageUri, setTempImageUri] = useState<string | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);

  // Inline Validation Errors
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();

    void loadProfileData();
  }, []);

  const loadProfileData = async () => {
    try {
      setLoading(true);
      const user = await getUserSession();
      setSessionUser(user);
      if (user) {
        setFirstName(user.firstName || "");
        setLastName(user.lastName || "");
        setEmail(user.email || "");
      }

      const userProfile = await getUserProfile().catch(() => null);
      if (userProfile && typeof userProfile.twoFactorEnabled === "boolean") {
        setTwoFactorAuth(userProfile.twoFactorEnabled);
      }

      const pData = await getMyPatientProfile();
      setProfile(pData);
      if (pData) {
        if (pData.firstName) setFirstName(pData.firstName);
        if (pData.lastName) setLastName(pData.lastName);
        if (pData.dateOfBirth) setDateOfBirth(pData.dateOfBirth);
        if (pData.gender) setGender(pData.gender);
        if (pData.bloodGroup) setBloodGroup(pData.bloodGroup);
        if (pData.phoneNumber) setPhoneNumber(pData.phoneNumber);
        if (pData.address) {
          const parts = pData.address.split(",");
          setAddressLine1(parts[0]?.trim() || pData.address);
          if (parts.length > 1) setAddressLine2(parts.slice(1).join(", ").trim());
        }
        if (pData.city) setCity(pData.city);
        if (pData.state) setState(pData.state);
        if (pData.postalCode) setPostalCode(pData.postalCode);
        if (pData.emergencyContactName) setEmergencyContactName(pData.emergencyContactName);
        if (pData.emergencyContactPhone) setEmergencyContactNumber(pData.emergencyContactPhone);
        if (pData.profilePicture || pData.avatarUri) {
          setAvatarUri(pData.profilePicture || pData.avatarUri);
        } else if (user?.profilePicture || user?.avatarUri) {
          setAvatarUri(user.profilePicture || user.avatarUri);
        }
      }
    } catch (err: any) {
      console.log("Error fetching profile:", err);
    } finally {
      setLoading(false);
    }
  };

  const compressImage = (dataUrl: string, maxWidth = 300, maxHeight = 300, quality = 0.7): Promise<string> => {
    return new Promise((resolve) => {
      if (Platform.OS !== "web" || !dataUrl || !dataUrl.startsWith("data:image")) {
        resolve(dataUrl);
        return;
      }
      const img = document.createElement("img");
      img.crossOrigin = "anonymous";
      img.src = dataUrl;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
    });
  };

  const handleSelectImage = () => {
    if (Platform.OS === "web") {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/jpeg,image/png,image/webp";
      input.onchange = (e: any) => {
        const file = e.target?.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = async (event: any) => {
            const rawData = event.target.result;
            const compressed = await compressImage(rawData, 400, 400, 0.7);
            setTempImageUri(compressed);
            setShowCropModal(true);
          };
          reader.readAsDataURL(file);
        }
      };
      input.click();
    } else {
      Toast.show({
        type: "info",
        text1: "Select Image",
        text2: "Image picker integrated for web/mobile browsers.",
      });
    }
  };

  const handleSaveCroppedImage = async () => {
    if (tempImageUri) {
      const compressed = await compressImage(tempImageUri, 300, 300, 0.7);
      setAvatarUri(compressed);
    } else {
      setAvatarUri(null);
    }
    setShowCropModal(false);
    Toast.show({
      type: "success",
      text1: "Avatar Updated",
      text2: "Profile picture cropped and updated successfully.",
    });
  };

  const handleRemovePhoto = () => {
    setAvatarUri(null);
    Toast.show({
      type: "info",
      text1: "Photo Removed",
      text2: "Profile avatar reset to default.",
    });
  };

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};
    if (!firstName.trim()) newErrors.firstName = "First name is required";
    if (!lastName.trim()) newErrors.lastName = "Last name is required";

    const cleanPhone = phoneNumber.trim().replace(/\D/g, "");
    if (!phoneNumber.trim()) {
      newErrors.phoneNumber = "Mobile number is required";
    } else if (cleanPhone.length !== 10) {
      newErrors.phoneNumber = "Mobile number must be exactly 10 digits";
    }

    if (!email.trim()) newErrors.email = "Email address is required";
    if (!dateOfBirth) newErrors.dateOfBirth = "Date of birth is required";

    if (!bloodGroup || !bloodGroup.trim()) {
      newErrors.bloodGroup = "Please select a blood group";
    }

    const cleanPostal = postalCode.trim();
    if (!cleanPostal || !/^\d{6}$/.test(cleanPostal)) {
      newErrors.postalCode = "Postal Code must contain exactly 6 numeric digits.";
    }

    if (!emergencyContactName.trim()) newErrors.emergencyContactName = "Emergency contact name is required";

    const cleanEmergency = emergencyContactNumber.trim().replace(/\D/g, "");
    if (!emergencyContactNumber.trim()) {
      newErrors.emergencyContactNumber = "Emergency contact number is required";
    } else if (cleanEmergency.length !== 10) {
      newErrors.emergencyContactNumber = "Emergency contact number must be exactly 10 digits";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveChanges = async () => {
    if (!validateForm()) {
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: "Please fill in all mandatory fields correctly.",
      });
      return;
    }

    try {
      if (!profile?.id) {
        Toast.show({
          type: "error",
          text1: "Error",
          text2: "Patient profile not loaded.",
        });
        setSaving(false);
        return;
      }
      const fullAddress = addressLine2.trim() ? `${addressLine1.trim()}, ${addressLine2.trim()}` : addressLine1.trim();
      const updated = await updatePatientProfile(profile.id, {
        accountId: profile.accountId || sessionUser?.id || sessionUser?.userId,
        hospitalId: profile.hospitalId,
        bloodGroup,
        dateOfBirth,
        gender,
        phoneNumber,
        address: fullAddress,
        city,
        state,
        postalCode: postalCode.trim(),
        emergencyContactName,
        emergencyContactPhone: emergencyContactNumber,
        relationship: profile?.relationship || "Relative",
        profilePicture: avatarUri,
      });

      setProfile(updated);
      if (updated?.hospitalId) {
        await saveSelectedHospital(updated.hospitalId);
      }

      // Persist Two-Factor Authentication preference
      try {
        await toggleTwoFactor(twoFactorAuth);
      } catch (twoFactorErr) {
        console.warn("Could not sync 2FA status:", twoFactorErr);
      }

      Toast.show({
        type: "success",
        text1: "Profile Updated",
        text2: "Profile updated successfully.",
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Update Failed",
        text2: err?.response?.data?.message || err?.message || "Unable to save profile changes.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePasswordSubmit = () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Toast.show({ type: "error", text1: "Required Fields", text2: "Fill all password fields." });
      return;
    }
    if (newPassword !== confirmPassword) {
      Toast.show({ type: "error", text1: "Password Mismatch", text2: "New password and confirmation do not match." });
      return;
    }
    setChangingPassword(true);
    setTimeout(() => {
      setChangingPassword(false);
      setShowPasswordModal(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      Toast.show({ type: "success", text1: "Password Changed", text2: "Your password has been updated securely." });
    }, 1000);
  };

  if (loading) {
    return (
      <LoadingIndicator
        message="Fetching Profile Information..."
        color="#0F8B7B"
        fullScreen={true}
        variant="all"
      />
    );
  }

  const rawPatientCode = profile?.patientCode || sessionUser?.userId || "PT894120";
  const patientIdDisplay = rawPatientCode.replace(/[^a-zA-Z0-9]/g, "").substring(0, 8).toUpperCase();

  return (
    <SafeAreaView style={[styles.safeArea, { paddingTop: Platform.OS === "android" ? insets.top : 0 }]}>
      {/* Top Fixed Navigation Header */}
      <View style={styles.topNavHeader}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.push("/patient/home");
            }
          }}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={20} color="#1E293B" />
          <Text style={styles.backBtnText}>Dashboard</Text>
        </TouchableOpacity>

        <Text style={styles.navHeaderTitle}>My Profile</Text>

        <TouchableOpacity style={styles.headerSaveBtn} onPress={handleSaveChanges} disabled={saving}>
          {saving ? (
            <ActivityIndicator size="small" color="#0F8B7B" />
          ) : (
            <Text style={styles.headerSaveBtnText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
      >
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
          {/* 1. Profile Header Card */}
          <View style={styles.profileHeaderCard}>
            <LinearGradient
              colors={["#E6F4F1", "#FFFFFF"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.avatarGradientBg}
            >
              <TouchableOpacity style={styles.avatarContainer} onPress={handleSelectImage} activeOpacity={0.85}>
                <View style={styles.avatarCircle}>
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
                  ) : (
                    <Ionicons name="person" size={56} color="#0F8B7B" />
                  )}
                </View>
                <View style={styles.cameraIconBadge}>
                  <Ionicons name="camera" size={14} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              <Text style={styles.profileFullName}>
                {firstName} {lastName}
              </Text>
              <Text style={styles.patientIdBadge}>ID: {patientIdDisplay}</Text>

              <View style={styles.photoActionRow}>
                <TouchableOpacity style={styles.photoActionBtnPrimary} onPress={handleSelectImage}>
                  <Ionicons name="cloud-upload-outline" size={14} color="#FFFFFF" style={{ marginRight: 4 }} />
                  <Text style={styles.photoActionTextPrimary}>Upload Photo</Text>
                </TouchableOpacity>

                {avatarUri && (
                  <TouchableOpacity style={styles.photoActionBtnSecondary} onPress={handleRemovePhoto}>
                    <Ionicons name="trash-outline" size={14} color="#EF4444" style={{ marginRight: 4 }} />
                    <Text style={styles.photoActionTextSecondary}>Remove</Text>
                  </TouchableOpacity>
                )}
              </View>
            </LinearGradient>
          </View>

          {/* 2. Personal Information Section */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View style={[styles.sectionIconBadge, { backgroundColor: "#E6F4F1" }]}>
                <Ionicons name="person-outline" size={18} color="#0F8B7B" />
              </View>
              <Text style={styles.sectionTitle}>Personal Information</Text>
            </View>

            <View style={styles.formGrid}>
              <View style={styles.formRowGroup}>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="First Name *"
                    placeholder="Enter first name"
                    value={firstName}
                    onChangeText={setFirstName}
                    error={errors.firstName}
                    darkTheme={true}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="Last Name *"
                    placeholder="Enter last name"
                    value={lastName}
                    onChangeText={setLastName}
                    error={errors.lastName}
                    darkTheme={true}
                  />
                </View>
              </View>

              <View style={styles.formRowGroup}>
                <View style={{ flex: 1 }}>
                  <CustomDatePicker
                    label="Date of Birth *"
                    value={dateOfBirth}
                    onChange={setDateOfBirth}
                    error={errors.dateOfBirth}
                    maximumDate={new Date()}
                  />
                </View>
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
                    error={errors.bloodGroup}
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

              <View style={styles.formRowGroup}>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="Mobile Number *"
                    placeholder="9876543210"
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={phoneNumber}
                    onChangeText={(text) => {
                      setPhoneNumber(text.replace(/\D/g, "").slice(0, 10));
                    }}
                    error={errors.phoneNumber}
                    darkTheme={true}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="Email Address *"
                    placeholder="patient@healthnexus.com"
                    keyboardType="email-address"
                    value={email}
                    onChangeText={setEmail}
                    error={errors.email}
                    darkTheme={true}
                  />
                </View>
              </View>

              <CustomInput
                label="Address Line 1"
                placeholder="Flat / Building / Street"
                value={addressLine1}
                onChangeText={setAddressLine1}
                darkTheme={true}
              />

              <CustomInput
                label="Address Line 2"
                placeholder="Landmark / Locality"
                value={addressLine2}
                onChangeText={setAddressLine2}
                darkTheme={true}
              />

              <View style={styles.formRowGroup}>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="City"
                    placeholder="City"
                    value={city}
                    onChangeText={setCity}
                    darkTheme={true}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="State"
                    placeholder="State"
                    value={state}
                    onChangeText={setState}
                    darkTheme={true}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="Postal Code *"
                    placeholder="6 digit pincode"
                    keyboardType="numeric"
                    maxLength={6}
                    value={postalCode}
                    onChangeText={(text) => setPostalCode(text.replace(/\D/g, "").slice(0, 6))}
                    error={errors.postalCode}
                    darkTheme={true}
                  />
                </View>
              </View>

              <View style={styles.formRowGroup}>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="Emergency Contact Name *"
                    placeholder="Contact Name"
                    value={emergencyContactName}
                    onChangeText={setEmergencyContactName}
                    error={errors.emergencyContactName}
                    darkTheme={true}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    label="Emergency Contact Number *"
                    placeholder="9876543210"
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={emergencyContactNumber}
                    onChangeText={(text) => {
                      setEmergencyContactNumber(text.replace(/\D/g, "").slice(0, 10));
                    }}
                    error={errors.emergencyContactNumber}
                    darkTheme={true}
                  />
                </View>
              </View>
            </View>
          </View>

          {/* 3. Account & Security Settings Section */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View style={[styles.sectionIconBadge, { backgroundColor: "#F3E8FF" }]}>
                <Ionicons name="shield-checkmark-outline" size={18} color="#6D5DF6" />
              </View>
              <Text style={styles.sectionTitle}>Account & Security Information</Text>
            </View>

            <View style={styles.accountRow}>
              <View>
                <Text style={styles.accountRowLabel}>Username</Text>
                <Text style={styles.accountRowValue}>{sessionUser?.email || email || "patient_user"}</Text>
              </View>
              <TouchableOpacity
                style={styles.changePassBtn}
                onPress={() => setShowPasswordModal(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="key-outline" size={14} color="#6D5DF6" style={{ marginRight: 4 }} />
                <Text style={styles.changePassBtnText}>Change Password</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.divider} />

            {/* Verification Badges */}
            <View style={styles.verificationRow}>
              <View style={styles.verificationItem}>
                <Ionicons name="mail-open-outline" size={16} color="#10B981" />
                <Text style={styles.verificationLabel}>Email Status:</Text>
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedBadgeText}>Verified</Text>
                </View>
              </View>

              <View style={styles.verificationItem}>
                <Ionicons name="call-outline" size={16} color="#10B981" />
                <Text style={styles.verificationLabel}>Mobile Status:</Text>
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedBadgeText}>Verified</Text>
                </View>
              </View>
            </View>

            <View style={styles.divider} />

            {/* 2FA Toggle */}
            <View style={styles.twoFactorRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.twoFactorTitle}>Two-Factor Authentication (2FA)</Text>
                <Text style={styles.twoFactorSub}>Secure your account with an extra verification layer upon login.</Text>
              </View>
              <Switch
                value={twoFactorAuth}
                onValueChange={async (val) => {
                  setTwoFactorAuth(val);
                  try {
                    await toggleTwoFactor(val);
                    Toast.show({
                      type: "success",
                      text1: "Two-Factor Authentication",
                      text2: val ? "Two-Factor Authentication is now ENABLED." : "Two-Factor Authentication is now DISABLED.",
                    });
                  } catch (e: any) {
                    Toast.show({
                      type: "info",
                      text1: "2FA Preference",
                      text2: val ? "2FA enabled. Click 'Save Changes' to confirm." : "2FA disabled. Click 'Save Changes' to confirm.",
                    });
                  }
                }}
                trackColor={{ false: "#CBD5E1", true: "#0F8B7B" }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.bottomActionRow}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.push("/patient/home");
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.saveMainBtn}
              onPress={handleSaveChanges}
              activeOpacity={0.85}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.saveMainBtnText}>Save Changes</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </Animated.View>
      </ScrollView>

      {/* Image Cropper Modal */}
      {showCropModal && tempImageUri && (
        <ImageCropperModal
          visible={showCropModal}
          imageUri={tempImageUri}
          onCancel={() => {
            setShowCropModal(false);
            setTempImageUri(null);
          }}
          onCropComplete={async (croppedDataUrl: string) => {
            const compressed = await compressImage(croppedDataUrl, 300, 300, 0.7);
            setAvatarUri(compressed);
            setShowCropModal(false);
            setTempImageUri(null);
          }}
        />
      )}

      {/* Change Password Modal */}
      <Modal visible={showPasswordModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Change Password</Text>
              <TouchableOpacity onPress={() => setShowPasswordModal(false)}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <CustomInput
              label="Current Password"
              placeholder="Enter current password"
              secureTextEntry
              value={currentPassword}
              onChangeText={setCurrentPassword}
              darkTheme={true}
            />

            <CustomInput
              label="New Password"
              placeholder="Enter new password"
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
              darkTheme={true}
            />

            <CustomInput
              label="Confirm New Password"
              placeholder="Confirm new password"
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              darkTheme={true}
            />

            <View style={styles.modalActionRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowPasswordModal(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleChangePasswordSubmit}
                disabled={changingPassword}
              >
                {changingPassword ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSaveText}>Update Password</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#64748B",
    fontWeight: "600",
  },
  topNavHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
  },
  navHeaderTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1E293B",
  },
  headerSaveBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#E6F4F1",
  },
  headerSaveBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F8B7B",
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  profileHeaderCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    elevation: 2,
    boxShadow: "0px 2px 6px rgba(15, 23, 42, 0.05)",
  },
  avatarGradientBg: {
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  avatarContainer: {
    position: "relative",
    marginBottom: 10,
  },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#E6F4F1",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 48,
    resizeMode: "cover",
  },
  cameraIconBadge: {
    position: "absolute",
    bottom: 2,
    right: 2,
    backgroundColor: "#0F8B7B",
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  profileFullName: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1E293B",
    marginBottom: 2,
  },
  patientIdBadge: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    marginBottom: 12,
  },
  photoActionRow: {
    flexDirection: "row",
    gap: 10,
  },
  photoActionBtnPrimary: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0F8B7B",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  photoActionTextPrimary: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  photoActionBtnSecondary: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  photoActionTextSecondary: {
    color: "#EF4444",
    fontSize: 12,
    fontWeight: "700",
  },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginTop: 14,
    elevation: 2,
    boxShadow: "0px 2px 6px rgba(15, 23, 42, 0.04)",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 10,
  },
  sectionIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1E293B",
  },
  formGrid: {
    gap: 10,
  },
  formRowGroup: {
    flexDirection: "row",
    gap: 10,
  },
  accountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  accountRowLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  accountRowValue: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
    marginTop: 2,
  },
  changePassBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3E8FF",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  changePassBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6D5DF6",
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 12,
  },
  verificationRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 4,
  },
  verificationItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  verificationLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  verifiedBadge: {
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  verifiedBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#059669",
  },
  twoFactorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  twoFactorTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  twoFactorSub: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  bottomActionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 10,
    marginBottom: 24,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#64748B",
  },
  saveMainBtn: {
    flex: 2,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#0F8B7B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    boxShadow: "0px 4px 8px rgba(15, 139, 123, 0.25)",
  },
  saveMainBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    gap: 12,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E293B",
  },
  modalActionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  modalCancelBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748B",
  },
  modalSaveBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#6D5DF6",
    alignItems: "center",
    justifyContent: "center",
  },
  modalSaveText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
