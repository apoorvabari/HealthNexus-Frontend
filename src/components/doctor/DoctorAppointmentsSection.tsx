import React from "react";
import { Text, View } from "react-native";

import { AppointmentResponse } from "../../services/AppointmentService";
import { doctorHomeStyles as styles } from "./doctorHomeStyles";

interface DoctorAppointmentsSectionProps {
  appointments: AppointmentResponse[];
}

export default function DoctorAppointmentsSection({
  appointments,
}: DoctorAppointmentsSectionProps) {
  return (
    <View style={styles.sectionCard}>
      <Text style={styles.sectionTitle}>My Appointments</Text>
      {appointments.length === 0 ? (
        <View style={styles.emptyActionBox}>
          <Text style={styles.emptyActionText}>No appointments found.</Text>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {appointments.map((appt) => (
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
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
