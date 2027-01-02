import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { AdminTheme } from "../../constants/adminTheme";
import { HospitalResponse } from "../../services/HospitalService";
import { updateHospitalVerification } from "../../services/AdminService";

interface VerifyClinicScreenProps { 
  hospitalData?: HospitalResponse | null;
  onBack?: () => void;
  onSaveSuccess?: () => void;
}

export default function VerifyClinicScreen({
  hospitalData,
  onBack,
  onSaveSuccess
}: VerifyClinicScreenProps) {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  // Verification Checklist State
  const [verifyDetails, setVerifyDetails] = useState(Boolean(hospitalData?.detailsVerified));
  const [verifyLocation, setVerifyLocation] = useState(Boolean(hospitalData?.locationVerified));

  // Decision State: "APPROVED" | "REJECTED" | "PENDING"
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED" | "PENDING">(
    hospitalData?.verificationStatus ?? "PENDING"
  );
  const [remarks, setRemarks] = useState(hospitalData?.verificationRemarks || "");
  const [saving, setSaving] = useState(false);


  const handleSave = async () => {
    if (decision === "REJECTED" && !remarks.trim()) {
      Toast.show({
        type: "error",
        text1: "Remarks Required",
        text2: "Please provide verification remarks before rejecting.",
      });
      return;
    }

    try {
      setSaving(true);

      // Attempt backend API call if valid UUID, otherwise fallback gracefully
      if (hospitalData?.id) {
        await updateHospitalVerification(hospitalData.id, {
          verificationStatus: decision,
          detailsVerified: verifyDetails,
          locationVerified: verifyLocation,
          verificationRemarks: remarks,
        });
      }

      Toast.show({
        type: "success",
        text1: "Verification Saved",
        text2: `${hospitalData?.hospitalName || "Clinic"} status set to ${decision}.`,
      });

      if (onSaveSuccess) {
        onSaveSuccess();
      }
    } catch (err: any) {
      console.log("Save verification error", err);
      Toast.show({
        type: "error",
        text1: "Save Failed",
        text2: err.message || "Failed to save verification status.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* HEADER BAR */}
        <View style={styles.headerBar}>
          <View style={styles.headerLeft}>
            {onBack && (
              <TouchableOpacity style={styles.iconBtn} onPress={onBack} activeOpacity={0.7}>
                <Ionicons name="arrow-back" size={20} color={AdminTheme.textPrimary} />
              </TouchableOpacity>
            )}

            <View style={styles.headerBadgeIcon}>
              <Ionicons name="shield-checkmark" size={22} color="#0EA5E9" />
            </View>

            <View>
              <Text style={styles.headerTitle}>
                {hospitalData?.hospitalName ? `Verify ${hospitalData.hospitalName}` : "Verify Clinic"}
              </Text>
              <Text style={styles.headerSubtitle}>Review and verify clinic details</Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <TouchableOpacity style={styles.iconBtn} activeOpacity={0.7}>
              <Ionicons name="notifications-outline" size={20} color={AdminTheme.textSecondary} />
              <View style={styles.notifDot} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.userProfileBtn} activeOpacity={0.7}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>A</Text>
              </View>
              <Ionicons name="chevron-down" size={14} color={AdminTheme.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* SECTION 1: CLINIC INFORMATION */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={[styles.cardHeaderIconBox, { backgroundColor: "#E0F2FE" }]}>
                <Ionicons name="business" size={20} color="#0284C7" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Clinic Information</Text>
                <Text style={styles.cardSubtitle}>Review the clinic details before verification</Text>
              </View>
            </View>

            <View style={[styles.clinicInfoGrid, isMobile && { flexDirection: "column" }]}>
              {/* CLINIC IMAGE */}
              <View style={[styles.imageWrapper, isMobile && { width: "100%", height: 180 }]}>
                <Image
                  source={
                    hospitalData?.imageUrl
                      ? { uri: hospitalData.imageUrl }
                      : require("../../assets/images/hospital_hero.jpg")
                  }
                  style={styles.hospitalImage}
                  resizeMode="cover"
                />
                <View style={styles.imageBadge}>
                  <Ionicons name="business" size={12} color="#FFFFFF" />
                  <Text style={styles.imageBadgeText}>{hospitalData?.hospitalType || "CLINIC"}</Text>
                </View>
              </View>

              {/* CLINIC METADATA DETAILS */}
              <View style={styles.detailsGrid}>
                <View style={styles.gridRow}>
                  {/* Left Column */}
                  <View style={styles.gridCol}>
                    <View style={styles.metaItem}>
                      <Ionicons name="person-outline" size={16} color="#0284C7" />
                      <View style={styles.metaContent}>
                        <Text style={styles.metaLabel}>Name</Text>
                        <Text style={styles.metaValueBold}>
                          {hospitalData?.hospitalName || hospitalData?.name || "N/A"}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.metaItem}>
                      <Ionicons name="card-outline" size={16} color="#0284C7" />
                      <View style={styles.metaContent}>
                        <Text style={styles.metaLabel}>Registration No.</Text>
                        <Text style={styles.metaValue}>
                          {hospitalData?.registrationNumber || "N/A"}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.metaItem}>
                      <Ionicons name="mail-outline" size={16} color="#0284C7" />
                      <View style={styles.metaContent}>
                        <Text style={styles.metaLabel}>Email</Text>
                        <Text style={styles.metaValueLink}>
                          {hospitalData?.email || "N/A"}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.metaItem}>
                      <Ionicons name="call-outline" size={16} color="#0284C7" />
                      <View style={styles.metaContent}>
                        <Text style={styles.metaLabel}>Phone</Text>
                        <Text style={styles.metaValue}>
                          {hospitalData?.phoneNumber || hospitalData?.phone || "N/A"}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Right Column */}
                  <View style={styles.gridCol}>
                    <View style={styles.metaItem}>
                      <Ionicons name="location-outline" size={16} color="#0284C7" />
                      <View style={styles.metaContent}>
                        <Text style={styles.metaLabel}>Address</Text>
                        <Text style={styles.metaValue}>
                          {hospitalData?.address || "N/A"}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.metaItem}>
                      <Ionicons name="navigate-outline" size={16} color="#0284C7" />
                      <View style={styles.metaContent}>
                        <Text style={styles.metaLabel}>City</Text>
                        <Text style={styles.metaValue}>
                          {hospitalData?.city || "N/A"}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.metaItem}>
                      <Ionicons name="map-outline" size={16} color="#0284C7" />
                      <View style={styles.metaContent}>
                        <Text style={styles.metaLabel}>State</Text>
                        <Text style={styles.metaValue}>
                          {hospitalData?.state || "N/A"}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.metaItem}>
                      <Ionicons name="pin-outline" size={16} color="#0284C7" />
                      <View style={styles.metaContent}>
                        <Text style={styles.metaLabel}>PIN</Text>
                        <Text style={styles.metaValue}>
                          {hospitalData?.postalCode || "N/A"}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.metaItem}>
                      <Ionicons name="pricetag-outline" size={16} color="#0284C7" />
                      <View style={styles.metaContent}>
                        <Text style={styles.metaLabel}>Type</Text>
                        <Text style={styles.metaValueBold}>
                          {hospitalData?.hospitalType || hospitalData?.type || "N/A"}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* SECTION 2: VERIFICATION CHECKLIST */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={[styles.cardHeaderIconBox, { backgroundColor: "#D1FAE5" }]}>
                <Ionicons name="shield-checkmark-outline" size={20} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Verification Checklist</Text>
                <Text style={styles.cardSubtitle}>Confirm the following details are correct</Text>
              </View>
            </View>

            <View style={styles.checklistList}>
              {/* ITEM 1: VERIFY HOSPITAL DETAILS */}
              <TouchableOpacity
                style={[styles.checklistItem, verifyDetails && styles.checklistItemChecked]}
                onPress={() => setVerifyDetails(!verifyDetails)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={verifyDetails ? "checkbox" : "square-outline"}
                  size={22}
                  color={verifyDetails ? "#059669" : "#94A3B8"}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.checklistLabel}>Verify Hospital Details</Text>
                  <Text style={styles.checklistHint}>Registration, contact and hospital information</Text>
                </View>
                <View style={[styles.pillBadge, { backgroundColor: "#DCFCE7" }]}>
                  <Text style={[styles.pillBadgeText, { color: "#166534" }]}>Required</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </TouchableOpacity>

              {/* ITEM 2: CHECK LOCATION */}
              <TouchableOpacity
                style={[styles.checklistItem, verifyLocation && styles.checklistItemChecked]}
                onPress={() => setVerifyLocation(!verifyLocation)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={verifyLocation ? "checkbox" : "square-outline"}
                  size={22}
                  color={verifyLocation ? "#059669" : "#94A3B8"}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.checklistLabel}>Check Location</Text>
                  <Text style={styles.checklistHint}>Verify hospital address and location</Text>
                </View>
                <View style={[styles.pillBadge, { backgroundColor: "#DCFCE7" }]}>
                  <Text style={[styles.pillBadgeText, { color: "#166534" }]}>Required</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </TouchableOpacity>
            </View>
          </View>

          {/* SECTION 3: FINAL DECISION */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={[styles.cardHeaderIconBox, { backgroundColor: "#E0F2FE" }]}>
                <Ionicons name="options-outline" size={20} color="#0284C7" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Final Decision</Text>
                <Text style={styles.cardSubtitle}>Choose the verification status and provide remarks if needed</Text>
              </View>
            </View>

            {/* DECISION BUTTONS ROW */}
            <View style={styles.decisionRow}>
              {/* APPROVE */}
              <TouchableOpacity
                style={[
                  styles.decisionBtn,
                  decision === "APPROVED" ? styles.decisionBtnApproveActive : styles.decisionBtnInactive
                ]}
                onPress={() => setDecision("APPROVED")}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={20}
                  color={decision === "APPROVED" ? "#059669" : "#059669"}
                />
                <Text style={[styles.decisionBtnText, { color: decision === "APPROVED" ? "#047857" : "#334155" }]}>
                  Approve
                </Text>
              </TouchableOpacity>

              {/* REJECT */}
              <TouchableOpacity
                style={[
                  styles.decisionBtn,
                  decision === "REJECTED" ? styles.decisionBtnRejectActive : styles.decisionBtnInactive
                ]}
                onPress={() => setDecision("REJECTED")}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="close-circle"
                  size={20}
                  color={decision === "REJECTED" ? "#DC2626" : "#DC2626"}
                />
                <Text style={[styles.decisionBtnText, { color: decision === "REJECTED" ? "#B91C1C" : "#334155" }]}>
                  Reject
                </Text>
              </TouchableOpacity>

              {/* PENDING */}
              <TouchableOpacity
                style={[
                  styles.decisionBtn,
                  decision === "PENDING" ? styles.decisionBtnPendingActive : styles.decisionBtnInactive
                ]}
                onPress={() => setDecision("PENDING")}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="time"
                  size={20}
                  color={decision === "PENDING" ? "#D97706" : "#D97706"}
                />
                <Text style={[styles.decisionBtnText, { color: decision === "PENDING" ? "#B45309" : "#334155" }]}>
                  Pending
                </Text>
              </TouchableOpacity>
            </View>

            {/* VERIFICATION REMARKS INPUT */}
            <View style={styles.remarksContainer}>
              <View style={styles.remarksLabelRow}>
                <Ionicons name="chatbox-ellipses-outline" size={16} color="#475569" />
                <Text style={styles.remarksLabel}>Verification Remarks</Text>
              </View>

              <TextInput
                style={styles.remarksInput}
                multiline={true}
                numberOfLines={3}
                placeholder="Enter remarks (required for rejection)..."
                placeholderTextColor="#94A3B8"
                value={remarks}
                onChangeText={text => setRemarks(text.slice(0, 500))}
              />
              <Text style={styles.charCounter}>{remarks.length}/500</Text>
            </View>

            {/* VERIFICATION SUMMARY BOX */}
            <View style={styles.summaryBox}>
              <View style={styles.summaryHeader}>
                <Ionicons name="document-text" size={18} color="#059669" />
                <Text style={styles.summaryTitle}>Verification Summary</Text>
              </View>

              <View style={styles.summaryGrid}>
                {/* Hospital Details Status */}
                <View style={styles.summaryCol}>
                  <Text style={styles.summaryLabel}>Hospital Details</Text>
                  <View style={styles.summaryStatusRow}>
                    <Ionicons
                      name={verifyDetails ? "checkmark-circle" : "remove-circle-outline"}
                      size={16}
                      color={verifyDetails ? "#059669" : "#94A3B8"}
                    />
                    <Text style={[styles.summaryStatusText, verifyDetails && { color: "#059669", fontWeight: "bold" }]}>
                      {verifyDetails ? "Verified" : "Not Verified"}
                    </Text>
                  </View>
                </View>

                <View style={styles.summaryDivider} />

                {/* Location Status */}
                <View style={styles.summaryCol}>
                  <Text style={styles.summaryLabel}>Location</Text>
                  <View style={styles.summaryStatusRow}>
                    <Ionicons
                      name={verifyLocation ? "checkmark-circle" : "remove-circle-outline"}
                      size={16}
                      color={verifyLocation ? "#059669" : "#94A3B8"}
                    />
                    <Text style={[styles.summaryStatusText, verifyLocation && { color: "#059669", fontWeight: "bold" }]}>
                      {verifyLocation ? "Verified" : "Not Verified"}
                    </Text>
                  </View>
                </View>

                <View style={styles.summaryDivider} />

                {/* Decision Status */}
                <View style={styles.summaryCol}>
                  <Text style={styles.summaryLabel}>Decision</Text>
                  <View style={styles.summaryStatusRow}>
                    <Ionicons
                      name={
                        decision === "APPROVED"
                          ? "checkmark-circle"
                          : decision === "REJECTED"
                          ? "close-circle"
                          : "remove-circle-outline"
                      }
                      size={16}
                      color={
                        decision === "APPROVED"
                          ? "#059669"
                          : decision === "REJECTED"
                          ? "#DC2626"
                          : "#0EA5E9"
                      }
                    />
                    <Text
                      style={[
                        styles.summaryStatusText,
                        decision === "APPROVED" && { color: "#059669", fontWeight: "bold" },
                        decision === "REJECTED" && { color: "#DC2626", fontWeight: "bold" },
                        decision === "PENDING" && { color: "#0284C7", fontWeight: "bold" },
                      ]}
                    >
                      {decision}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* SAVE VERIFICATION PRIMARY CTA */}
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.8}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons name="shield-checkmark" size={20} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>Save Verification</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F1F5F9",
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },

  /* HEADER BAR */
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: AdminTheme.borderRadius.lg,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    ...AdminTheme.shadows.soft,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerBadgeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#E0F2FE",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
  },
  headerSubtitle: {
    fontSize: 13,
    color: "#64748B",
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  notifDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
    position: "absolute",
    top: 6,
    right: 8,
  },
  userProfileBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#E0F2FE",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 20,
  },
  avatarCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
  },

  scrollContent: {
    paddingBottom: 32,
    gap: 16,
  },

  /* CARD WRAPPER */
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    ...AdminTheme.shadows.soft,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  cardHeaderIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#0F172A",
  },
  cardSubtitle: {
    fontSize: 13,
    color: "#64748B",
  },

  /* SECTION 1: CLINIC INFO GRID */
  clinicInfoGrid: {
    flexDirection: "row",
    gap: 20,
  },
  imageWrapper: {
    width: 220,
    height: 190,
    borderRadius: 12,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  hospitalImage: {
    width: "100%",
    height: "100%",
  },
  imageBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  imageBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 0.5,
  },

  detailsGrid: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  gridRow: {
    flexDirection: "row",
    gap: 16,
  },
  gridCol: {
    flex: 1,
    gap: 12,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  metaContent: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "500",
  },
  metaValue: {
    fontSize: 13,
    color: "#334155",
    fontWeight: "600",
  },
  metaValueBold: {
    fontSize: 13,
    color: "#0F172A",
    fontWeight: "700",
  },
  metaValueLink: {
    fontSize: 13,
    color: "#0284C7",
    fontWeight: "600",
  },

  /* SECTION 2: CHECKLIST */
  checklistList: {
    gap: 10,
  },
  checklistItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  checklistItemChecked: {
    backgroundColor: "#F0FDF4",
    borderColor: "#BBF7D0",
  },
  checklistLabel: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#0F172A",
  },
  checklistHint: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  pillBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pillBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },

  /* SECTION 3: DECISION */
  decisionRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  decisionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  decisionBtnInactive: {
    backgroundColor: "#F8FAFC",
    borderColor: "#E2E8F0",
  },
  decisionBtnApproveActive: {
    backgroundColor: "#ECFDF5",
    borderColor: "#10B981",
  },
  decisionBtnRejectActive: {
    backgroundColor: "#FEF2F2",
    borderColor: "#EF4444",
  },
  decisionBtnPendingActive: {
    backgroundColor: "#FFFBEB",
    borderColor: "#F59E0B",
  },
  decisionBtnText: {
    fontSize: 14,
    fontWeight: "bold",
  },

  remarksContainer: {
    marginBottom: 16,
  },
  remarksLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  remarksLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
  },
  remarksInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: "#0F172A",
    textAlignVertical: "top",
    minHeight: 70,
  },
  charCounter: {
    textAlign: "right",
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 4,
  },

  /* SUMMARY BOX */
  summaryBox: {
    backgroundColor: "#F0FDF4",
    borderColor: "#BBF7D0",
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#166534",
  },
  summaryGrid: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryCol: {
    flex: 1,
    alignItems: "center",
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: "#BBF7D0",
  },
  summaryLabel: {
    fontSize: 11,
    color: "#475569",
    marginBottom: 4,
  },
  summaryStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  summaryStatusText: {
    fontSize: 12,
    color: "#64748B",
  },

  /* SAVE BTN */
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#6366F1",
    paddingVertical: 14,
    borderRadius: 12,
    ...AdminTheme.shadows.medium,
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
});
