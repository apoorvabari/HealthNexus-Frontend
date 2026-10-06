import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View, 
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";

import {
  ConsentType,
  updateConsent,
} from "../../services/ConsentService";

interface AppointmentConsentModalProps {
  visible: boolean;
  onGranted: () => void;
  onCancel: () => void;
}

export default function AppointmentConsentModal({
  visible,
  onGranted,
  onCancel,
}: AppointmentConsentModalProps) {
  const [granting, setGranting] = useState(false);

  const handleGrant = async () => {
    try {
      setGranting(true);

      const allConsentTypes: ConsentType[] = [
        "APPOINTMENT_BOOKING",
        "MEDICAL_RECORD_SHARING",
        "PRESCRIPTION_ACCESS",
      ];

      for (const type of allConsentTypes) {
        await updateConsent({
          consentType: type,
          status: "GRANTED",
        });
      }

      Toast.show({
        type: "success",
        text1: "Consents Granted",
        text2: "All healthcare processing consents have been recorded.",
      });

      onGranted();
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Consent Failed",
        text2:
          error?.response?.data?.message ||
          error?.message ||
          "Unable to save healthcare consents.",
      });
    } finally {
      setGranting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconContainer}>
            <Ionicons
              name="shield-checkmark-outline"
              size={30}
              color="#0F766E"
            />
          </View>

          <Text style={styles.title}>
            Appointment Booking Consent
          </Text>

          <Text style={styles.description}>
            Before booking an appointment, HealthNexus requires your
            consent to process and use your appointment information
            for scheduling and healthcare coordination.
          </Text>

          <View style={styles.infoBox}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color="#0284C7"
            />

            <Text style={styles.infoText}>
              You can revoke this consent later from your consent
              settings.
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.grantButton,
              granting && styles.disabledButton,
            ]}
            onPress={handleGrant}
            disabled={granting}
            activeOpacity={0.85}
          >
            {granting ? (
              <ActivityIndicator
                color="#FFFFFF"
                size="small"
              />
            ) : (
              <>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={19}
                  color="#FFFFFF"
                />

                <Text style={styles.grantButtonText}>
                  I Agree & Continue
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={onCancel}
            disabled={granting}
          >
            <Text style={styles.cancelButtonText}>
              Cancel
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },

  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 22,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 12,
    },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 14,
  },

  iconContainer: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 14,
  },

  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
    textAlign: "center",
    marginBottom: 10,
  },

  description: {
    fontSize: 14,
    lineHeight: 21,
    color: "#475569",
    textAlign: "center",
  },

  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
    padding: 12,
    marginTop: 16,
    marginBottom: 18,
  },

  infoText: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    lineHeight: 18,
    color: "#334155",
  },

  grantButton: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: "#0F766E",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },

  disabledButton: {
    opacity: 0.65,
  },

  grantButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },

  cancelButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },

  cancelButtonText: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "700",
  },
});
