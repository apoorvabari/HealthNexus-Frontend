import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { AppointmentService } from '../../services/AppointmentService';

export default function ReceptionistAppointmentModal({ doctorId, hospitalId, onClose, onSuccess }: any) {
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [reason, setReason] = useState('');
  const [queueStatus, setQueueStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (doctorId) {
      loadQueuePreview();
    }
  }, [doctorId]);

  const loadQueuePreview = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const data = await AppointmentService.getDoctorQueueStatus(doctorId, today);
      setQueueStatus(data);
    } catch (err) {
      console.error('Failed to load queue status preview', err);
    }
  };

  const handleAddWalkInToQueue = async () => {
    if (!selectedPatientId) {
      Alert.alert('Error', 'Please select or enter a patient profile ID.');
      return;
    }

    try {
      setLoading(true);
      await AppointmentService.addWalkInToQueue({
        patientId: selectedPatientId,
        doctorId,
        departmentId: queueStatus?.departmentId || '',
        reason: reason || 'Walk-in Consultation',
      });
      setLoading(false);
      Alert.alert('Success', 'Walk-in patient added to live queue successfully.');
      onSuccess?.();
      onClose?.();
    } catch (error: any) {
      setLoading(false);
      Alert.alert('Booking Error', error?.response?.data?.message || 'Could not add walk-in to queue.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Register Walk-In Patient</Text>

      <Text style={styles.label}>Patient ID / Health ID</Text>
      <TextInput
        style={styles.input}
        placeholder="Enter Patient UUID or Health ID"
        value={selectedPatientId}
        onChangeText={setSelectedPatientId}
      />

      <Text style={styles.label}>Live Queue Status</Text>
      <View style={styles.queuePreviewBox}>
        <Text style={styles.queueText}>Now Consulting: {queueStatus?.currentConsulting || 'None'}</Text>
        <Text style={styles.queueText}>Waiting Patients: {queueStatus?.waitingCount || 0}</Text>
        <Text style={styles.queueText}>Estimated Wait: ~{queueStatus?.estimatedWaitMinutes || 0} min</Text>
      </View>

      <Text style={styles.label}>Reason for Visit</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Symptoms / Reason"
        multiline
        value={reason}
        onChangeText={setReason}
      />

      <TouchableOpacity style={styles.primaryBtn} onPress={handleAddWalkInToQueue} disabled={loading}>
        <Text style={styles.btnText}>{loading ? 'Adding to Queue...' : 'Add Patient to Live Queue'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: '#ffffff', borderRadius: 12 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#1e293b', marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6, marginTop: 12 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, fontSize: 14, backgroundColor: '#f8fafc' },
  textArea: { height: 80, textAlignVertical: 'top' },
  queuePreviewBox: { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0', padding: 12, borderRadius: 8, gap: 4 },
  queueText: { fontSize: 13, color: '#166534', fontWeight: '500' },
  primaryBtn: { backgroundColor: '#0284c7', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 20 },
  btnText: { color: '#ffffff', fontSize: 15, fontWeight: 'bold' },
});
