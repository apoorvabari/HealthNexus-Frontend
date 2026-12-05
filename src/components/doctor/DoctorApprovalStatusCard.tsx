import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { DoctorResponse } from "../../services/DoctorService";
import PrimaryButton from "../buttons/PrimaryButton";
import { doctorHomeStyles as styles } from "./doctorHomeStyles";

interface DoctorApprovalStatusCardProps {
  profile: DoctorResponse;
  onRefresh: () => void;
  onOpenEditModal: () => void;
}

export default function DoctorApprovalStatusCard({
  profile,
  onRefresh,
  onOpenEditModal,
}: DoctorApprovalStatusCardProps) {
  return (
    <View style={styles.formCard}>
      <View style={styles.approvalStatusHeader}>
        <Ionicons
          name={
            profile.verificationStatus === "REJECTED"
              ? "close-circle"
              : "shield-half-outline"
          }
          size={28}
          color={
            profile.verificationStatus === "REJECTED" ? "#DC2626" : "#D97706"
          }
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>
            {profile.verificationStatus === "REJECTED"
              ? "Verification Rejected"
              : profile.verificationStatus === "APPROVED"
                ? "Account Inactive / Suspended"
                : "Profile Submitted — Pending Admin Approval"}
          </Text>
          <Text style={styles.emptyText}>
            {profile.verificationStatus === "REJECTED"
              ? "Your profile was rejected by the hospital administrator. Update your profile details and contact Admin."
              : profile.verificationStatus === "APPROVED"
                ? "Your doctor account is currently inactive or suspended. Contact your hospital administrator."
                : "Your professional profile has been submitted. Hospital operations will unlock once an Admin verifies and approves your profile."}
          </Text>
        </View>
      </View>
      {profile.verificationRemarks ? (
        <View style={styles.remarksNoticeBox}>
          <Text style={styles.remarksNoticeLabel}>Admin Remarks:</Text>
          <Text style={styles.remarksNoticeText}>
            {profile.verificationRemarks}
          </Text>
        </View>
      ) : null}
      <View style={styles.submittedSummaryCard}>
        <Text style={styles.submittedSummaryLine}>
          Hospital: {profile.hospitalName || "N/A"}
        </Text>
        <Text style={styles.submittedSummaryLine}>
          Department: {profile.departmentName || "N/A"}
        </Text>
        <Text style={styles.submittedSummaryLine}>
          Specialization: {profile.specialization || "N/A"}
        </Text>
        <Text style={styles.submittedSummaryLine}>
          Qualification: {profile.qualification || "N/A"}
        </Text>
        <Text style={styles.submittedSummaryLine}>
          License Number: {profile.licenseNumber || "N/A"}
        </Text>
        <Text style={styles.submittedSummaryLine}>
          Verification Status: {profile.verificationStatus || "PENDING"}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
        <PrimaryButton
          title="Refresh Status"
          onPress={onRefresh}
          style={{ flex: 1, backgroundColor: "#0284C7" }}
        />
        <PrimaryButton
          title="Edit Profile"
          onPress={onOpenEditModal}
          style={{ flex: 1, backgroundColor: "#38BDF8" }}
        />
      </View>
    </View>
  );
}
