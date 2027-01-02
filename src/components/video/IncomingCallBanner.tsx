import React from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface IncomingCallBannerProps {
  visible: boolean;
  callerName: string;
  callerRole: "DOCTOR" | "PATIENT";
  onAccept: () => void;
  onDecline: () => void;
}

export default function IncomingCallBanner({
  visible,
  callerName,
  callerRole,
  onAccept,
  onDecline,
}: IncomingCallBannerProps) {
  if (!visible) return null;

  const displayName =
    callerRole === "DOCTOR" && !callerName.toLowerCase().startsWith("dr.")
      ? `Dr. ${callerName}`
      : callerName;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name="videocam" size={28} color="#FFFFFF" />
          </View>
          <Text style={styles.title}>Incoming Video Call</Text>
          <Text style={styles.subtitle}>
            {displayName} is calling you for a video consultation.
          </Text>
          <View style={styles.actions}>
            <TouchableOpacity accessibilityRole="button" style={styles.declineBtn} onPress={onDecline}>
              <Ionicons name="close" size={18} color="#FFFFFF" />
              <Text style={styles.btnText}>Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" style={styles.acceptBtn} onPress={onAccept}>
              <Ionicons name="call" size={18} color="#FFFFFF" />
              <Text style={styles.btnText}>Accept & Join</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#0D9488",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  title: {
    fontSize: 19,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: "#475569",
    textAlign: "center",
    marginBottom: 20,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  declineBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#DC2626",
    paddingVertical: 12,
    borderRadius: 10,
  },
  acceptBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#0D9488",
    paddingVertical: 12,
    borderRadius: 10,
  },
  btnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },
});
