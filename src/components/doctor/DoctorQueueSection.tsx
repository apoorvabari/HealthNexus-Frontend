import React from "react";
import { Text, TouchableOpacity, View } from "react-native";

import { QueueResponse } from "../../services/QueueService";
import { doctorHomeStyles as styles } from "./doctorHomeStyles";

interface DoctorQueueSectionProps {
  queue: QueueResponse[];
  calledPatient: QueueResponse | undefined;
  hasActiveConsultation: boolean;
  onCallNext: () => void;
  onStartConsultation: (queueId: string) => void;
  onSkipPatient: (queueId: string) => void;
  onRefresh: () => void;
  renderActiveConsultation: () => React.ReactNode;
}

export default function DoctorQueueSection({
  queue,
  calledPatient,
  hasActiveConsultation,
  onCallNext,
  onStartConsultation,
  onSkipPatient,
  onRefresh,
  renderActiveConsultation,
}: DoctorQueueSectionProps) {
  return (
    <>
      {/* Active Consultation Desk */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Active Consultation Desk</Text>
        {hasActiveConsultation ? (
          renderActiveConsultation()
        ) : calledPatient ? (
          <View style={styles.activeCalledBox}>
            <Text style={styles.activePatientTitle}>
              PATIENT CALLED TO DESK
            </Text>
            <Text style={[styles.activeToken, { color: "#38BDF8" }]}>
              {calledPatient.tokenNumber}
            </Text>
            <Text
              style={[
                styles.activePatientLabel,
                {
                  color: "#0F172A",
                  fontSize: 18,
                  fontWeight: "700",
                  marginVertical: 4,
                },
              ]}
            >
              👤 {calledPatient.patientName || "Patient"}
            </Text>
            <Text style={styles.activePatientLabel}>
              Appointment Ref: {calledPatient.appointmentNumber}
            </Text>
            <View style={[styles.calledActionRow, { marginTop: 12 }]}>
              <TouchableOpacity
                style={[styles.halfActionBtn, styles.startBtn]}
                onPress={() => onStartConsultation(calledPatient.id)}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryActionBtnText}>🩺 Start</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.halfActionBtn, styles.skipBtn]}
                onPress={() => onSkipPatient(calledPatient.id)}
                activeOpacity={0.8}
              >
                <Text style={styles.skipBtnText}>⏭️ Skip</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.emptyActionBox}>
            <Text style={styles.emptyActionText}>
              No patient currently called or in consultation.
            </Text>
            <TouchableOpacity
              style={styles.callNextBtn}
              onPress={onCallNext}
              activeOpacity={0.85}
            >
              <Text style={styles.callNextBtnText}>📢 Call Next Patient</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Queue List */}
      <View style={styles.queueHeaderRow}>
        <Text style={styles.sectionTitle}>Today's Queue List</Text>
        <TouchableOpacity
          style={styles.refreshLink}
          onPress={onRefresh}
          activeOpacity={0.8}
        >
          <Text style={styles.refreshLinkText}>🔄 Refresh</Text>
        </TouchableOpacity>
      </View>
      {queue.length === 0 ? (
        <View style={styles.emptyQueueCard}>
          <Text style={styles.emptyQueueText}>
            No tokens generated for today yet.
          </Text>
        </View>
      ) : (
        <View style={styles.queueList}>
          {queue.map((item) => {
            const statusKey = (item.queueStatus || "").toLowerCase();
            return (
              <View key={item.id} style={styles.queueItemCard}>
                <View style={styles.queueItemLeft}>
                  <View style={styles.tokenBadge}>
                    <Text style={styles.tokenText}>{item.tokenNumber}</Text>
                    <Text style={styles.queueNumText}>#{item.queueNumber}</Text>
                  </View>
                  <View>
                    <Text style={styles.appointmentNum}>
                      Appt: {item.appointmentNumber}
                    </Text>
                    <Text
                      style={[
                        styles.appointmentNum,
                        {
                          color: "#0F172A",
                          fontWeight: "500",
                          marginTop: 2,
                        },
                      ]}
                    >
                      👤 {item.patientName || "Patient"}
                    </Text>
                    <Text style={styles.checkedInTime}>
                      In:{" "}
                      {item.checkedInTime &&
                      !isNaN(new Date(item.checkedInTime).getTime())
                        ? new Date(item.checkedInTime).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "N/A"}
                    </Text>
                  </View>
                </View>
                <View style={styles.queueItemRight}>
                  <Text
                    style={[
                      styles.statusBadge,
                      (styles as any)[statusKey] || styles.waiting,
                    ]}
                  >
                    {item.queueStatus}
                  </Text>
                  {(item.queueStatus === "WAITING" ||
                    item.queueStatus === "CALLED") && (
                    <TouchableOpacity
                      style={styles.inlineSkipBtn}
                      onPress={() => onSkipPatient(item.id)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.inlineSkipText}>Skip</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </>
  );
}
