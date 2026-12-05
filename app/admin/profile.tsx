import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import * as ImagePicker from "expo-image-picker";

import { AdminTheme } from "../../src/constants/adminTheme";
import {
  getAuthToken,
  getUserSession,
  saveSession,
} from "../../src/storage/AuthStorage";
import { getMyProfile, updateMyProfile } from "../../src/services/UserService";
import DeleteProfileButton from "../../src/components/buttons/DeleteProfileButton";

export default function AdminProfileScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isTablet = width >= 768;
  const horizontalPadding = isTablet ? 28 : isCompact ? 14 : 20;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [sessionUser, setSessionUser] = useState<any>(null);

  const [accountName, setAccountName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState("");
  const [nameError, setNameError] = useState("");

  useEffect(() => {
    loadProfileData();
  }, []);

  const loadProfileData = async () => {
    try {
      setLoading(true);
      const user = await getUserSession();
      if (!user || user.role?.toLowerCase() !== "admin") {
        router.replace("/select-portal");
        return;
      }

      let mergedUser = user;
      try {
        const freshProfile = await getMyProfile();
        mergedUser = {
          ...user,
          ...freshProfile,
          accountName:
            [freshProfile.firstName, freshProfile.lastName]
              .filter(Boolean)
              .join(" ") ||
            user.accountName ||
            "Admin",
        };
      } catch {
        // Fallback to cached session if profile fetch fails
      }

      setSessionUser(mergedUser);
      const displayName =
        mergedUser.accountName ||
        [mergedUser.firstName, mergedUser.lastName].filter(Boolean).join(" ") ||
        "Admin";
      setAccountName(displayName);
      setPhoneNumber(mergedUser.phoneNumber || "");
      setProfileImage(mergedUser.profilePicture || null);
      setPhoneError("");
      setNameError("");
    } catch {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Failed to load admin profile.",
      });
    } finally {
      setLoading(false);
    }
  };

  const persistAvatar = async (base64Img: string | null) => {
    try {
      const updatedFromApi = await updateMyProfile({
        profilePicture: base64Img || "",
      });
      const token = (await getAuthToken()) || sessionUser?.token || "";
      const updatedUser = {
        ...sessionUser,
        ...updatedFromApi,
        profilePicture: base64Img,
      };
      await saveSession(token, updatedUser);
      setSessionUser(updatedUser);
      Toast.show({
        type: "success",
        text1: base64Img ? "Profile Photo Updated" : "Profile Photo Removed",
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Upload Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Could not save profile photo.",
      });
    }
  };

  const processPickedAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    let base64Data = asset.base64 || null;
    if (!base64Data && asset.uri) {
      if (Platform.OS === "web") {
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

  const handlePhoneChange = (text: string) => {
    const digitsOnly = text.replace(/[^0-9]/g, "").slice(0, 10);
    setPhoneNumber(digitsOnly);
    if (digitsOnly.length > 0 && digitsOnly.length < 10) {
      setPhoneError("Phone number must be exactly 10 digits.");
    } else {
      setPhoneError("");
    }
  };

  const handleSaveProfile = async () => {
    const trimmedName = accountName.trim();
    const cleanPhone = phoneNumber.trim();

    let hasError = false;
    if (trimmedName.length < 2) {
      setNameError("Full name must be at least 2 characters.");
      hasError = true;
    } else {
      setNameError("");
    }

    if (!/^[0-9]{10}$/.test(cleanPhone)) {
      setPhoneError("Phone number must be exactly 10 digits.");
      hasError = true;
    } else {
      setPhoneError("");
    }

    if (hasError) {
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: "Please fix the highlighted fields before saving.",
      });
      return;
    }

    const nameParts = trimmedName.split(/\s+/);
    const firstName = nameParts[0] || trimmedName;
    const lastName = nameParts.slice(1).join(" ");

    try {
      setSaving(true);
      const updatedFromApi = await updateMyProfile({
        firstName,
        lastName,
        phoneNumber: cleanPhone,
      });

      const token = (await getAuthToken()) || sessionUser?.token || "";
      const updatedUser = {
        ...sessionUser,
        ...updatedFromApi,
        accountName: trimmedName,
        firstName: updatedFromApi?.firstName || firstName,
        lastName: updatedFromApi?.lastName ?? lastName,
        phoneNumber: updatedFromApi?.phoneNumber || cleanPhone,
      };
      await saveSession(token, updatedUser);
      setSessionUser(updatedUser);
      setIsEditing(false);

      Toast.show({
        type: "success",
        text1: "Profile Updated",
        text2: "Administrator account details saved.",
      });
    } catch (err: any) {
      const apiMsg =
        err?.response?.data?.message ||
        err?.response?.data?.errors?.phoneNumber ||
        err?.message ||
        "Could not update profile.";
      Toast.show({
        type: "error",
        text1: "Update Failed",
        text2: apiMsg,
      });
    } finally {
      setSaving(false);
    }
  };

  const formatLastLogin = (dateStr?: string) => {
    if (!dateStr) return "Unknown";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "Unknown";
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/admin/home");
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={AdminTheme.primary} />
      </View>
    );
  }

  const displayName =
    sessionUser?.accountName ||
    [sessionUser?.firstName, sessionUser?.lastName].filter(Boolean).join(" ") ||
    "Administrator";
  const adminInitial = displayName.charAt(0).toUpperCase();
  const adminId = sessionUser?.userId || sessionUser?.id || "ADMIN";

  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient
        colors={["#F8FAFC", "#F1F5F9", "#E0E7FF"]}
        style={styles.gradientContainer}
      >
        <View
          style={[styles.topHeader, { paddingHorizontal: horizontalPadding }]}
        >
          <View style={styles.topHeaderLeft}>
            <TouchableOpacity onPress={handleBack} style={styles.iconBtn}>
              <Ionicons
                name="arrow-back"
                size={20}
                color={AdminTheme.textSecondary}
              />
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.breadcrumb}>Admin Console</Text>
              <Text
                style={styles.headerTitle}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                Administrator Profile
              </Text>
            </View>
          </View>
          <View style={styles.topHeaderRight}>
            <TouchableOpacity onPress={loadProfileData} style={styles.iconBtn}>
              <Ionicons
                name="refresh"
                size={20}
                color={AdminTheme.primaryDark}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.replace("/logout")}
              style={[styles.iconBtn, styles.logoutIconBtn]}
            >
              <Ionicons
                name="log-out-outline"
                size={20}
                color={AdminTheme.danger}
              />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: horizontalPadding },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Identity Banner */}
          <View style={styles.identityCard}>
            <View style={styles.identityHeaderRow}>
              <TouchableOpacity
                style={styles.avatarCircle}
                onPress={handleAvatarPress}
                activeOpacity={0.8}
              >
                {profileImage ? (
                  <Image
                    source={{ uri: `data:image/jpeg;base64,${profileImage}` }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <Text style={styles.avatarText}>{adminInitial}</Text>
                )}
                <View style={styles.cameraBadge}>
                  <Ionicons name="camera" size={14} color={AdminTheme.primary} />
                </View>
              </TouchableOpacity>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={styles.adminName}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {displayName}
                </Text>
                <Text
                  style={styles.adminEmail}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {sessionUser?.email || "admin@healthnexus.com"}
                </Text>
                <View style={styles.badgeRow}>
                  <View style={styles.roleBadge}>
                    <Text style={styles.roleBadgeText}>
                      {(sessionUser?.role || "ADMIN").toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.statusBadge}>
                    <View style={styles.statusDot} />
                    <Text style={styles.statusBadgeText}>ACTIVE</Text>
                  </View>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setIsEditing((prev) => !prev);
                  setPhoneError("");
                  setNameError("");
                }}
                style={styles.editToggleBtn}
              >
                <Ionicons
                  name={isEditing ? "close-outline" : "create-outline"}
                  size={18}
                  color={AdminTheme.primary}
                />
                {!isCompact && (
                  <Text style={styles.editToggleText}>
                    {isEditing ? "Cancel" : "Edit"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.metaGrid}>
              <View
                style={[styles.metaChip, isTablet && styles.metaChipTablet]}
              >
                <Ionicons
                  name="key-outline"
                  size={16}
                  color={AdminTheme.primary}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.metaLabel}>Admin ID</Text>
                  <Text
                    style={styles.metaValue}
                    numberOfLines={1}
                    ellipsizeMode="middle"
                  >
                    {String(adminId)}
                  </Text>
                </View>
              </View>
              <View
                style={[styles.metaChip, isTablet && styles.metaChipTablet]}
              >
                <Ionicons
                  name="time-outline"
                  size={16}
                  color={AdminTheme.primary}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.metaLabel}>Last Login</Text>
                  <Text style={styles.metaValue} numberOfLines={1}>
                    {formatLastLogin(sessionUser?.lastLogin)}
                  </Text>
                </View>
              </View>
              <View
                style={[styles.metaChip, isTablet && styles.metaChipTablet]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={16}
                  color={AdminTheme.primary}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.metaLabel}>Access Scope</Text>
                  <Text style={styles.metaValue} numberOfLines={1}>
                    Full Platform Governance
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Edit Form or Account Details */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>
              {isEditing ? "Update Account Details" : "Account & Security Info"}
            </Text>
            <Text style={styles.sectionSubtitle}>
              Administrative credentials and contact information
            </Text>

            {isEditing ? (
              <View style={{ gap: 14 }}>
                <View>
                  <Text style={styles.fieldLabel}>Full Name *</Text>
                  <TextInput
                    style={[styles.input, nameError ? styles.inputError : null]}
                    value={accountName}
                    onChangeText={(val) => {
                      setAccountName(val);
                      if (val.trim().length >= 2) setNameError("");
                    }}
                    placeholder="Enter administrator name"
                    placeholderTextColor={AdminTheme.textMuted}
                  />
                  {nameError ? (
                    <Text style={styles.errorText}>{nameError}</Text>
                  ) : null}
                </View>
                <View>
                  <Text style={styles.fieldLabel}>Email Address</Text>
                  <TextInput
                    style={[styles.input, styles.inputDisabled]}
                    value={sessionUser?.email || ""}
                    editable={false}
                  />
                  <Text style={styles.helperText}>
                    Email address cannot be changed here.
                  </Text>
                </View>
                <View>
                  <Text style={styles.fieldLabel}>Phone Number *</Text>
                  <TextInput
                    style={[
                      styles.input,
                      phoneError ? styles.inputError : null,
                    ]}
                    value={phoneNumber}
                    onChangeText={handlePhoneChange}
                    placeholder="Enter 10-digit phone number"
                    placeholderTextColor={AdminTheme.textMuted}
                    keyboardType="number-pad"
                    maxLength={10}
                  />
                  {phoneError ? (
                    <Text style={styles.errorText}>{phoneError}</Text>
                  ) : (
                    <Text style={styles.helperText}>
                      Must be exactly 10 numeric digits.
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveProfile}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.saveBtnText}>Save Changes</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.detailRows}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Full Name</Text>
                  <Text style={styles.detailValue}>{displayName}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Email Address</Text>
                  <Text style={styles.detailValue}>
                    {sessionUser?.email || "—"}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Phone Number</Text>
                  <Text style={styles.detailValue}>
                    {sessionUser?.phoneNumber || "Not set"}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Assigned Role</Text>
                  <Text style={styles.detailValue}>
                    {(sessionUser?.role || "ADMIN").toUpperCase()}
                  </Text>
                </View>
                <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                  <Text style={styles.detailLabel}>Last Active Login</Text>
                  <Text style={styles.detailValue}>
                    {formatLastLogin(sessionUser?.lastLogin)}
                  </Text>
                </View>
              </View>
            )}
          </View>

          <DeleteProfileButton />
        </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: AdminTheme.background },
  gradientContainer: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: AdminTheme.background,
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    backgroundColor: AdminTheme.surface,
    borderBottomWidth: 1,
    borderBottomColor: AdminTheme.border,
  },
  topHeaderLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginRight: 8,
  },
  topHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: AdminTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: AdminTheme.border,
    justifyContent: "center",
    alignItems: "center",
  },
  logoutIconBtn: {
    backgroundColor: AdminTheme.dangerBg,
    borderColor: "rgba(239,68,68,0.2)",
  },
  breadcrumb: {
    fontSize: 11,
    fontWeight: "600",
    color: AdminTheme.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: AdminTheme.textPrimary,
  },
  scrollContent: {
    paddingVertical: 20,
    paddingBottom: 40,
    width: "100%",
    gap: 16,
  },
  identityCard: {
    backgroundColor: AdminTheme.surface,
    borderRadius: AdminTheme.borderRadius.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: AdminTheme.border,
    ...AdminTheme.shadows.medium,
  },
  identityHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 18,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: AdminTheme.primaryBg,
    borderWidth: 2,
    borderColor: AdminTheme.primary,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    flexShrink: 0,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: "800",
    color: AdminTheme.primary,
  },
  avatarImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  cameraBadge: {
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
  },
  adminName: {
    fontSize: 20,
    fontWeight: "800",
    color: AdminTheme.textPrimary,
  },
  adminEmail: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  roleBadge: {
    backgroundColor: AdminTheme.primaryBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: AdminTheme.primary,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: AdminTheme.successBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: AdminTheme.success,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: AdminTheme.success,
  },
  editToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: AdminTheme.primaryBg,
    flexShrink: 0,
  },
  editToggleText: {
    fontSize: 13,
    fontWeight: "700",
    color: AdminTheme.primary,
  },
  metaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metaChip: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: AdminTheme.surfaceAlt,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },
  metaChipTablet: {
    flex: 1,
    minWidth: 180,
    width: undefined,
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: AdminTheme.textMuted,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: "700",
    color: AdminTheme.textPrimary,
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: AdminTheme.surface,
    borderRadius: AdminTheme.borderRadius.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: AdminTheme.border,
    ...AdminTheme.shadows.soft,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: AdminTheme.textPrimary,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    marginTop: 2,
    marginBottom: 16,
  },
  detailRows: {
    borderTopWidth: 1,
    borderTopColor: AdminTheme.border,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: AdminTheme.border,
    gap: 12,
    flexWrap: "wrap",
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: AdminTheme.textSecondary,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: "700",
    color: AdminTheme.textPrimary,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: AdminTheme.textPrimary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: AdminTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: AdminTheme.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: AdminTheme.textPrimary,
  },
  inputDisabled: {
    opacity: 0.65,
  },
  inputError: {
    borderColor: AdminTheme.danger,
  },
  errorText: {
    fontSize: 12,
    color: AdminTheme.danger,
    fontWeight: "600",
    marginTop: 4,
  },
  helperText: {
    fontSize: 11,
    color: AdminTheme.textMuted,
    marginTop: 4,
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: AdminTheme.primary,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 4,
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
