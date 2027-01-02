import React, { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import Toast from "react-native-toast-message";

import { AppointmentResponse } from "../../services/AppointmentService";
import {
  VIDEO_CONSULTATION_ENABLED,
  VideoSignalMessage,
  generateCallSessionId,
  sendVideoSignal,
  subscribeIncomingVideoCalls,
} from "../../services/VideoSignalingService";
import VideoConsultationModal from "../video/VideoConsultationModal";
import IncomingCallBanner from "../video/IncomingCallBanner";
import { doctorHomeStyles as styles } from "./doctorHomeStyles";

interface DoctorAppointmentsSectionProps {
  appointments: AppointmentResponse[];
  currentUserId?: string;
}

export default function DoctorAppointmentsSection({
  appointments,
  currentUserId = "",
}: DoctorAppointmentsSectionProps) {
  const [videoAppt, setVideoAppt] = useState<AppointmentResponse | null>(null);
  const [activeCallSessionId, setActiveCallSessionId] = useState<string | undefined>(undefined);
  const [isCallee, setIsCallee] = useState(false);
  const [incomingInvite, setIncomingInvite] = useState<VideoSignalMessage | null>(null);

  useEffect(() => {
    if (!VIDEO_CONSULTATION_ENABLED || !currentUserId) return;
    let sub: { unsubscribe: () => void } | null = null;
    let active = true;

    subscribeIncomingVideoCalls(currentUserId, (signal) => {
      if (!active || signal.type !== "CALL_INVITE") return;
      if (signal.senderUserId === currentUserId) return;
      if (videoAppt) {
        sendVideoSignal(signal.appointmentId, {
          callSessionId: signal.callSessionId,
          type: "CALL_BUSY",
        }).catch(() => {});
        return;
      }
      setIncomingInvite(signal);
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
  }, [currentUserId, videoAppt]);

  const handleStartOutgoing = (appt: AppointmentResponse) => {
    if (videoAppt) {
      Toast.show({
        type: "info",
        text1: "Call Already Active",
        text2: "End the current video consultation before starting another.",
      });
      return;
    }
    setActiveCallSessionId(generateCallSessionId());
    setIsCallee(false);
    setVideoAppt(appt);
  };

  const handleAcceptInvite = () => {
    if (!incomingInvite) return;
    if (videoAppt) {
      Toast.show({
        type: "info",
        text1: "Already in a Call",
        text2: "End the active call before accepting another.",
      });
      return;
    }
    const matched = appointments.find((a) => a.id === incomingInvite.appointmentId);
    const targetAppt: AppointmentResponse =
      matched ||
      ({
        id: incomingInvite.appointmentId,
        patientName: incomingInvite.senderName || "Patient",
      } as AppointmentResponse);
    setActiveCallSessionId(incomingInvite.callSessionId);
    setIsCallee(true);
    setIncomingInvite(null);
    setVideoAppt(targetAppt);
  };

  const handleDeclineInvite = () => {
    if (!incomingInvite) return;
    sendVideoSignal(incomingInvite.appointmentId, {
      callSessionId: incomingInvite.callSessionId,
      type: "CALL_DECLINE",
    }).catch(() => {});
    setIncomingInvite(null);
  };

  return (
    <View style={styles.sectionCard}>
      <Text style={styles.sectionTitle}>My Appointments</Text>
      {appointments.length === 0 ? (
        <View style={styles.emptyActionBox}>
          <Text style={styles.emptyActionText}>No appointments found.</Text>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {appointments.map((appt) => {
            const canCall =
              VIDEO_CONSULTATION_ENABLED &&
              appt.appointmentStatus === "IN_PROGRESS";
            return (
              <View key={appt.id} style={styles.apptCard}>
                <View style={styles.apptCardHeader}>
                  <Text style={styles.apptNumber}>{appt.appointmentNumber}</Text>
                  <Text
                    style={[
                      styles.apptStatusBadge,
                      appt.appointmentStatus === "COMPLETED"
                        ? styles.apptCompleted
                        : appt.appointmentStatus === "CANCELLED"
                          ? styles.apptCancelled
                          : styles.apptScheduled,
                    ]}
                  >
                    {appt.appointmentStatus}
                  </Text>
                </View>
                <Text style={styles.apptPatient}>
                  👤 {appt.patientName || "Patient"}
                </Text>
                <Text style={styles.apptDate}>
                  📅 {appt.appointmentDate} at {appt.appointmentTime}
                </Text>
                {appt.remarks ? (
                  <Text style={styles.apptRemarks}>💬 {appt.remarks}</Text>
                ) : null}
                {canCall ? (
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => handleStartOutgoing(appt)}
                    activeOpacity={0.85}
                    style={{
                      marginTop: 10,
                      backgroundColor: "#0D9488",
                      paddingVertical: 8,
                      paddingHorizontal: 14,
                      borderRadius: 8,
                      alignSelf: "flex-start",
                    }}
                  >
                    <Text
                      style={{
                        color: "#FFFFFF",
                        fontWeight: "700",
                        fontSize: 13,
                      }}
                    >
                      📹 Call Patient (Beta)
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
      {VIDEO_CONSULTATION_ENABLED && incomingInvite ? (
        <IncomingCallBanner
          visible={Boolean(incomingInvite)}
          callerName={incomingInvite.senderName || "Patient"}
          callerRole="PATIENT"
          onAccept={handleAcceptInvite}
          onDecline={handleDeclineInvite}
        />
      ) : null}
      {VIDEO_CONSULTATION_ENABLED && videoAppt ? (
        <VideoConsultationModal
          visible={Boolean(videoAppt)}
          appointmentId={videoAppt.id}
          currentUserId={currentUserId}
          role="DOCTOR"
          participantName={videoAppt.patientName || "Patient"}
          callSessionId={activeCallSessionId}
          isCallee={isCallee}
          onClose={() => {
            setVideoAppt(null);
            setActiveCallSessionId(undefined);
            setIsCallee(false);
          }}
        />
      ) : null}
    </View>
  );
}
