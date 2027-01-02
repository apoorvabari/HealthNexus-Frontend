import React, { useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import Toast from "react-native-toast-message";

import { QueueResponse } from "../../services/QueueService";
import { MedicalRecordResponse } from "../../services/MedicalRecordService";
import { PrescriptionResponse } from "../../services/PrescriptionService";
import { VIDEO_CONSULTATION_ENABLED } from "../../services/VideoSignalingService";
import VideoConsultationModal from "../video/VideoConsultationModal";
import CustomInput from "../inputs/CustomInput";
import PrimaryButton from "../buttons/PrimaryButton";
import { doctorHomeStyles as styles } from "./doctorHomeStyles";

export interface PrescriptionMedicineFormItem {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

interface DoctorConsultationWorkspaceProps {
  activeConsultation: QueueResponse;
  loadingPatientData: boolean;
  patientDataError: string;
  onRetryPatientData: (queueItem: QueueResponse) => void;
  patientMedicalRecords: MedicalRecordResponse[];
  patientPrescriptions: PrescriptionResponse[];
  consultationDiagnosis: string;
  setConsultationDiagnosis: (v: string) => void;
  consultationNotes: string;
  setConsultationNotes: (v: string) => void;
  savingMedicalRecord: boolean;
  medicalRecordSaved: boolean;
  medicalRecordId: string | null;
  onSaveMedicalRecord: () => void;
  prescriptionMedicines: PrescriptionMedicineFormItem[];
  onAddMedicine: () => void;
  onRemoveMedicine: (index: number) => void;
  onMedicineChange: (
    index: number,
    field: keyof PrescriptionMedicineFormItem,
    value: string,
  ) => void;
  prescriptionInstructions: string;
  setPrescriptionInstructions: (v: string) => void;
  savingPrescription: boolean;
  prescriptionSaved: boolean;
  prescriptionId: string | null;
  onSavePrescription: () => void;
  visitSummary: string;
  setVisitSummary: (v: string) => void;
  savingVisit: boolean;
  visitSaved: boolean;
  onSaveVisit: () => void;
  onCompleteConsultation: (queueId: string) => void;
  currentUserId?: string;
}

export default function DoctorConsultationWorkspace({
  activeConsultation,
  loadingPatientData,
  patientDataError,
  onRetryPatientData,
  patientMedicalRecords,
  patientPrescriptions,
  consultationDiagnosis,
  setConsultationDiagnosis,
  consultationNotes,
  setConsultationNotes,
  savingMedicalRecord,
  medicalRecordSaved,
  medicalRecordId,
  onSaveMedicalRecord,
  prescriptionMedicines,
  onAddMedicine,
  onRemoveMedicine,
  onMedicineChange,
  prescriptionInstructions,
  setPrescriptionInstructions,
  savingPrescription,
  prescriptionSaved,
  prescriptionId,
  onSavePrescription,
  visitSummary,
  setVisitSummary,
  savingVisit,
  visitSaved,
  onSaveVisit,
  onCompleteConsultation,
  currentUserId = "",
}: DoctorConsultationWorkspaceProps) {
  const [showVideoModal, setShowVideoModal] = useState(false);

  return (
    <View style={styles.consultationWorkspace}>
      {/* Consultation Header */}
      <View style={styles.consultationHeader}>
        <View style={styles.patientIndicatorRow}>
          <View style={styles.pulseDot} />
          <Text style={styles.activePatientTitle}>
            CONSULTATION IN PROGRESS
          </Text>
        </View>

        <Text style={styles.activeToken}>{activeConsultation.tokenNumber}</Text>

        <Text style={styles.consultationPatientName}>
          👤 {activeConsultation.patientName || "Patient"}
        </Text>

        <Text style={styles.activePatientLabel}>
          Appointment Ref: {activeConsultation.appointmentNumber || "N/A"}
        </Text>

        {VIDEO_CONSULTATION_ENABLED && activeConsultation.appointmentId ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setShowVideoModal(true)}
            activeOpacity={0.85}
            style={{
              marginTop: 12,
              backgroundColor: "#0D9488",
              paddingVertical: 10,
              paddingHorizontal: 16,
              borderRadius: 10,
              alignSelf: "flex-start",
            }}
          >
            <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13 }}>
              📹 Video Consultation (Beta)
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {VIDEO_CONSULTATION_ENABLED && activeConsultation.appointmentId ? (
        <VideoConsultationModal
          visible={showVideoModal}
          appointmentId={activeConsultation.appointmentId}
          currentUserId={currentUserId}
          role="DOCTOR"
          participantName={activeConsultation.patientName || "Patient"}
          onClose={() => setShowVideoModal(false)}
        />
      ) : null}

      {/* Patient Information */}
      <View style={styles.workspaceSection}>
        <Text style={styles.workspaceSectionTitle}>👤 Patient Information</Text>

        <View style={styles.patientInfoGrid}>
          <View style={styles.patientInfoItem}>
            <Text style={styles.patientInfoLabel}>Patient Name</Text>
            <Text style={styles.patientInfoValue}>
              {activeConsultation.patientName || "N/A"}
            </Text>
          </View>

          <View style={styles.patientInfoItem}>
            <Text style={styles.patientInfoLabel}>Patient ID</Text>
            <Text style={styles.patientInfoValue}>
              {activeConsultation.patientId || "N/A"}
            </Text>
          </View>

          <View style={styles.patientInfoItem}>
            <Text style={styles.patientInfoLabel}>Appointment</Text>
            <Text style={styles.patientInfoValue}>
              {activeConsultation.appointmentNumber || "N/A"}
            </Text>
          </View>

          <View style={styles.patientInfoItem}>
            <Text style={styles.patientInfoLabel}>Token</Text>
            <Text style={styles.patientInfoValue}>
              {activeConsultation.tokenNumber || "N/A"}
            </Text>
          </View>
        </View>
      </View>

      {/* Loading / Error / Records */}
      {loadingPatientData ? (
        <View style={styles.patientLoadingBox}>
          <ActivityIndicator size="small" color="#38BDF8" />
          <Text style={styles.patientLoadingText}>
            Loading patient history...
          </Text>
        </View>
      ) : patientDataError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {patientDataError}</Text>

          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => onRetryPatientData(activeConsultation)}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {/* Previous Medical History */}
          <View style={styles.workspaceSection}>
            <View style={styles.workspaceSectionHeader}>
              <Text style={styles.workspaceSectionTitle}>
                📋 Previous Medical History
              </Text>

              <Text style={styles.countBadge}>
                {patientMedicalRecords.length}
              </Text>
            </View>

            {patientMedicalRecords.length === 0 ? (
              <View style={styles.emptyHistoryBox}>
                <Text style={styles.emptyHistoryText}>
                  No previous medical records found.
                </Text>
              </View>
            ) : (
              patientMedicalRecords.map((record) => (
                <View key={record.id} style={styles.historyCard}>
                  <View style={styles.historyHeader}>
                    <Text style={styles.historyDate}>
                      {record.recordDate || "Date unavailable"}
                    </Text>

                    <Text style={styles.historyDoctor}>
                      {record.doctorName || "Doctor"}
                    </Text>
                  </View>

                  <Text style={styles.historyDiagnosis}>
                    {record.diagnosis || "No diagnosis recorded"}
                  </Text>

                  {record.notes ? (
                    <Text style={styles.historyNotes}>{record.notes}</Text>
                  ) : null}

                  {record.appointmentNumber ? (
                    <Text style={styles.historyAppointment}>
                      Appointment: {record.appointmentNumber}
                    </Text>
                  ) : null}
                </View>
              ))
            )}
          </View>

          {/* Previous Prescriptions */}
          <View style={styles.workspaceSection}>
            <View style={styles.workspaceSectionHeader}>
              <Text style={styles.workspaceSectionTitle}>
                💊 Previous Prescriptions
              </Text>

              <Text style={styles.countBadge}>
                {patientPrescriptions.length}
              </Text>
            </View>

            {patientPrescriptions.length === 0 ? (
              <View style={styles.emptyHistoryBox}>
                <Text style={styles.emptyHistoryText}>
                  No previous prescriptions found.
                </Text>
              </View>
            ) : (
              patientPrescriptions.map((prescription) => (
                <View
                  key={prescription.id}
                  style={styles.prescriptionHistoryCard}
                >
                  <View style={styles.historyHeader}>
                    <Text style={styles.historyDate}>
                      {prescription.prescriptionDate || "Date unavailable"}
                    </Text>

                    <Text style={styles.historyDoctor}>
                      {prescription.doctorName || "Doctor"}
                    </Text>
                  </View>

                  {prescription.instructions ? (
                    <Text style={styles.prescriptionInstructions}>
                      {prescription.instructions}
                    </Text>
                  ) : null}

                  {prescription.medicines &&
                  prescription.medicines.length > 0 ? (
                    prescription.medicines.map((medicine) => (
                      <View key={medicine.id} style={styles.medicineRow}>
                        <Text style={styles.medicineName}>
                          {medicine.medicineName}
                        </Text>

                        <Text style={styles.medicineDetails}>
                          {medicine.dosage} • {medicine.frequency} •{" "}
                          {medicine.duration}
                        </Text>

                        {medicine.instructions ? (
                          <Text style={styles.medicineInstructions}>
                            {medicine.instructions}
                          </Text>
                        ) : null}
                      </View>
                    ))
                  ) : (
                    <Text style={styles.emptyHistoryText}>
                      No medicines recorded.
                    </Text>
                  )}
                </View>
              ))
            )}
          </View>

          {/* Current Consultation */}
          <View style={styles.workspaceSection}>
            <Text style={styles.workspaceSectionTitle}>
              🩺 Current Consultation
            </Text>

            <Text style={styles.inputLabel}>Diagnosis *</Text>

            <CustomInput
              label=""
              placeholder="Enter patient diagnosis"
              value={consultationDiagnosis}
              onChangeText={setConsultationDiagnosis}
              darkTheme={true}
            />

            <Text style={styles.inputLabel}>Doctor Notes</Text>

            <CustomInput
              label=""
              placeholder="Enter clinical notes, observations, advice..."
              value={consultationNotes}
              onChangeText={setConsultationNotes}
              darkTheme={true}
              multiline
            />

            <PrimaryButton
              title={
                medicalRecordSaved
                  ? "✓ Medical Record Saved"
                  : "Save Medical Record"
              }
              onPress={onSaveMedicalRecord}
              loading={savingMedicalRecord}
              disabled={savingMedicalRecord || medicalRecordSaved}
              style={{
                marginTop: 12,
                backgroundColor: medicalRecordSaved ? "#16A34A" : "#38BDF8",
              }}
            />

            {medicalRecordSaved && medicalRecordId ? (
              <View style={styles.savedRecordBox}>
                <Text style={styles.savedRecordTitle}>
                  ✓ Medical Record Saved
                </Text>

                <Text style={styles.savedRecordId}>
                  Record ID: {medicalRecordId}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Prescription */}
          <View style={styles.workspaceSection}>
            <Text style={styles.workspaceSectionTitle}>
              💊 Create Prescription
            </Text>

            <Text style={styles.inputLabel}>Medicines</Text>

            {prescriptionMedicines.map((medicine, index) => (
              <View key={index} style={styles.medicineFormCard}>
                <View style={styles.medicineFormHeader}>
                  <Text style={styles.medicineFormTitle}>
                    Medicine {index + 1}
                  </Text>

                  {prescriptionMedicines.length > 1 && (
                    <TouchableOpacity onPress={() => onRemoveMedicine(index)}>
                      <Text style={styles.removeMedicineText}>Remove</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <CustomInput
                  label=""
                  placeholder="Medicine name *"
                  value={medicine.medicineName}
                  onChangeText={(value) =>
                    onMedicineChange(index, "medicineName", value)
                  }
                  darkTheme={true}
                />

                <CustomInput
                  label=""
                  placeholder="Dosage e.g. 500 mg *"
                  value={medicine.dosage}
                  onChangeText={(value) =>
                    onMedicineChange(index, "dosage", value)
                  }
                  darkTheme={true}
                />

                <CustomInput
                  label=""
                  placeholder="Frequency e.g. Twice daily *"
                  value={medicine.frequency}
                  onChangeText={(value) =>
                    onMedicineChange(index, "frequency", value)
                  }
                  darkTheme={true}
                />

                <CustomInput
                  label=""
                  placeholder="Duration e.g. 5 days *"
                  value={medicine.duration}
                  onChangeText={(value) =>
                    onMedicineChange(index, "duration", value)
                  }
                  darkTheme={true}
                />

                <CustomInput
                  label=""
                  placeholder="Medicine-specific instructions"
                  value={medicine.instructions}
                  onChangeText={(value) =>
                    onMedicineChange(index, "instructions", value)
                  }
                  darkTheme={true}
                  multiline
                />
              </View>
            ))}

            <TouchableOpacity
              style={styles.addMedicineBtn}
              onPress={onAddMedicine}
              activeOpacity={0.85}
            >
              <Text style={styles.addMedicineBtnText}>
                + Add Another Medicine
              </Text>
            </TouchableOpacity>

            <Text style={styles.inputLabel}>
              General Prescription Instructions
            </Text>

            <CustomInput
              label=""
              placeholder="Enter general instructions for the patient..."
              value={prescriptionInstructions}
              onChangeText={setPrescriptionInstructions}
              darkTheme={true}
              multiline
            />

            {!prescriptionSaved ? (
              <TouchableOpacity
                style={[styles.primaryActionBtn, styles.prescriptionBtn]}
                onPress={onSavePrescription}
                disabled={savingPrescription}
                activeOpacity={0.85}
              >
                {savingPrescription ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryActionBtnText}>
                    💊 Save Prescription
                  </Text>
                )}
              </TouchableOpacity>
            ) : (
              <View style={styles.prescriptionSavedBox}>
                <Text style={styles.prescriptionSavedText}>
                  ✅ Prescription Saved
                </Text>

                {prescriptionId ? (
                  <Text style={styles.prescriptionIdText}>
                    Prescription ID: {prescriptionId}
                  </Text>
                ) : null}
              </View>
            )}
          </View>

          {/* Save Visit */}
          <View style={styles.workspaceSection}>
            <Text style={styles.workspaceSectionTitle}>📝 Save Visit</Text>

            <Text style={styles.inputLabel}>Visit Summary / Remarks *</Text>

            <CustomInput
              label=""
              placeholder="Enter comprehensive visit summary..."
              value={visitSummary}
              onChangeText={setVisitSummary}
              darkTheme={true}
              multiline
            />

            {!visitSaved ? (
              <PrimaryButton
                title="Save Visit"
                onPress={onSaveVisit}
                loading={savingVisit}
                disabled={savingVisit || !medicalRecordSaved}
                style={{
                  marginTop: 12,
                  backgroundColor: medicalRecordSaved ? "#0284C7" : "#94A3B8",
                }}
              />
            ) : (
              <View style={styles.visitSavedBox}>
                <Text style={styles.visitSavedText}>
                  ✓ Visit Saved Successfully
                </Text>
              </View>
            )}
          </View>
        </>
      )}

      {/* Complete Consultation */}
      <TouchableOpacity
        style={[styles.primaryActionBtn, styles.completeBtn, { marginTop: 12 }]}
        onPress={() => {
          if (!medicalRecordSaved) {
            Toast.show({
              type: "error",
              text1: "Medical Record Required",
              text2:
                "Save the medical record before completing the consultation.",
            });
            return;
          }

          if (!visitSaved) {
            Toast.show({
              type: "error",
              text1: "Save Visit Required",
              text2: "Save the visit before completing the consultation.",
            });
            return;
          }

          onCompleteConsultation(activeConsultation.id);
        }}
        activeOpacity={0.85}
      >
        <Text style={styles.primaryActionBtnText}>
          ✅ Complete Consultation
        </Text>
      </TouchableOpacity>
    </View>
  );
}
