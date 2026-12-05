import React, { useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";

import {
  DoctorAffiliationResponse,
  switchActiveHospital,
} from "../../services/DoctorService";
import { updateSessionHospital } from "../../storage/AuthStorage";
import { doctorHomeStyles as styles } from "./doctorHomeStyles";

interface DoctorHospitalSwitcherProps {
  affiliations: DoctorAffiliationResponse[];
  activeHospitalId?: string;
  onSwitched: () => Promise<void>;
}

export default function DoctorHospitalSwitcher({
  affiliations,
  activeHospitalId,
  onSwitched,
}: DoctorHospitalSwitcherProps) {
  const [switchingHospitalId, setSwitchingHospitalId] = useState<string | null>(
    null,
  );

  const activeAffiliations = affiliations.filter((a) => a.status === "ACTIVE");
  if (activeAffiliations.length <= 1) {
    return null;
  }

  const handleSwitch = async (aff: DoctorAffiliationResponse) => {
    if (
      switchingHospitalId ||
      aff.activeDuty ||
      aff.hospitalId === activeHospitalId
    ) {
      return;
    }

    try {
      setSwitchingHospitalId(aff.hospitalId);
      await switchActiveHospital(aff.hospitalId);
      await updateSessionHospital(aff.hospitalId);
      Toast.show({
        type: "success",
        text1: "Hospital Context Switched",
        text2: `Active duty set to ${aff.hospitalName || "selected hospital"}.`,
      });
      await onSwitched();
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Switch Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to switch active hospital.",
      });
    } finally {
      setSwitchingHospitalId(null);
    }
  };

  return (
    <View style={styles.switcherCard}>
      <View style={styles.switcherHeader}>
        <Text style={styles.switcherTitle}>ACTIVE DUTY HOSPITAL</Text>
        <Ionicons name="business-outline" size={16} color="#0284C7" />
      </View>
      <View style={styles.switcherChipRow}>
        {activeAffiliations.map((aff) => {
          const isCurrent =
            aff.activeDuty || aff.hospitalId === activeHospitalId;
          const isLoading = switchingHospitalId === aff.hospitalId;
          return (
            <TouchableOpacity
              key={aff.id}
              style={[
                styles.switcherChip,
                isCurrent && styles.switcherChipActive,
              ]}
              onPress={() => handleSwitch(aff)}
              disabled={Boolean(switchingHospitalId)}
              activeOpacity={0.8}
            >
              {isLoading ? (
                <ActivityIndicator
                  size="small"
                  color={isCurrent ? "#FFFFFF" : "#0284C7"}
                />
              ) : (
                <Ionicons
                  name={isCurrent ? "checkmark-circle" : "radio-button-off"}
                  size={15}
                  color={isCurrent ? "#FFFFFF" : "#64748B"}
                />
              )}
              <Text
                style={[
                  styles.switcherChipText,
                  isCurrent && styles.switcherChipTextActive,
                ]}
              >
                {aff.hospitalName || "Hospital"}
                {aff.departmentName ? ` • ${aff.departmentName}` : ""}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
