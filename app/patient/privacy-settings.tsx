import React, { useState, useEffect, useMemo } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ActivityIndicator,
  Alert,
  Animated,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';

import {
  ConsentService,
  DoctorConsentRequest,
  ConsentResponse,
  ConsentType,
} from '../../src/services/ConsentService';
import { CustomSelect } from '../../src/components/inputs/CustomSelect';
import LoadingIndicator from '../../src/components/ui/LoadingIndicator';

export default function PatientPrivacySettings() {
  const router = useRouter();
  const [consents, setConsents] = useState<ConsentResponse[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);

  // Modal State
  const [isModalVisible, setIsModalVisible] = useState<boolean>(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [accessLevel, setAccessLevel] = useState<'ALL_RECORDS' | 'APPOINTMENT_ONLY'>('ALL_RECORDS');
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Dynamic Error Alert Banner State
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Entrance Animations
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [slideAnim] = useState(() => new Animated.Value(15));

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/patient/home');
    }
  };

  useEffect(() => {
    loadData();

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const loadData = async () => {
    try {
      setLoading(true);
      setErrorBanner(null);

      const [consentsRes, doctorsRes] = await Promise.all([
        ConsentService.getMyConsents(),
        ConsentService.getAvailableDoctors(),
      ]);

      const rawConsents = (consentsRes as any)?.data ?? consentsRes ?? [];
      setConsents(Array.isArray(rawConsents) ? rawConsents : []);

      const rawDoctors =
        (doctorsRes as any)?.data?.content ??
        (doctorsRes as any)?.data ??
        (doctorsRes as any)?.content ??
        doctorsRes ??
        [];
      setDoctors(Array.isArray(rawDoctors) ? rawDoctors : []);
    } catch (err: any) {
      setErrorBanner(err.response?.data?.message || 'Unable to load privacy preferences');
    } finally {
      setLoading(false);
    }
  };

  const handleAuthorizePress = () => {
    setErrorBanner(null);
    setSelectedDoctorId('');
    setAccessLevel('ALL_RECORDS');
    setIsModalVisible(true);
  };

  const handleGrantSubmit = async () => {
    if (!selectedDoctorId) {
      Alert.alert('Selection Required', 'Please choose a consulting doctor to authorize.');
      return;
    }

    setSubmitting(true);
    setErrorBanner(null);

    try {
      await Promise.all([
        ConsentService.updateConsent({
          doctorId: selectedDoctorId,
          consentType: 'MEDICAL_RECORD_SHARING',
          status: 'GRANTED',
        }),
        ConsentService.updateConsent({
          doctorId: selectedDoctorId,
          consentType: 'PRESCRIPTION_ACCESS',
          status: 'GRANTED',
        }),
      ]);
      setIsModalVisible(false);
      Alert.alert(
        'Success',
        'Medical record and prescription access granted for the selected doctor.',
      );
      loadData();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Unable to update consent';
      setErrorBanner(`Grant Failed: ${msg}`);
    } finally {
      setSubmitting(false);
    }
  };

  const promptRevokeDoctor = (doctorId: string | number, doctorName: string) => {
    Alert.alert(
      'Confirm Revocation',
      `Are you sure you want to revoke Dr. ${doctorName}'s access to your medical records?`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => {
            setUpdatingKey(null);
          },
        },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: () => handleRevokeDoctor(doctorId),
        },
      ]
    );
  };

  const handleRevokeDoctor = async (doctorId: string | number) => {
    const key = String(doctorId);
    const previousConsents = [...consents];

    // Optimistic UI update: mark doctor consent as REVOKED immediately
    setConsents((prev) =>
      prev.map((c) => {
        const idMatch = String(c.doctorId) === key || String((c.doctor as any)?.id) === key;
        return idMatch ? { ...c, status: 'REVOKED' as const } : c;
      })
    );

    try {
      setUpdatingKey(key);
      setErrorBanner(null);
      await ConsentService.revokeDoctorConsent(doctorId);
      Toast.show({
        type: 'info',
        text1: 'Doctor Access Revoked',
        text2: 'Permission has been revoked for this doctor. They can no longer access your records.',
      });
      await loadData();
    } catch (err: any) {
      // Revert optimistic update on failure
      setConsents(previousConsents);
      const msg = err.response?.data?.message || 'Unable to revoke doctor consent. Please retry.';
      setErrorBanner(`Revoke Failed: ${msg}. Your previous privacy settings remain intact.`);
      Toast.show({
        type: 'error',
        text1: 'Revocation Failed',
        text2: 'Doctor access could not be revoked. Tap to retry.',
      });
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleRegrantDoctor = async (doctorId: string | number, doctorName: string) => {
    const key = String(doctorId);
    const previousConsents = [...consents];

    // Optimistic UI update: mark doctor consent as GRANTED immediately
    setConsents((prev) =>
      prev.map((c) => {
        const idMatch = String(c.doctorId) === key || String((c.doctor as any)?.id) === key;
        return idMatch ? { ...c, status: 'GRANTED' as const } : c;
      })
    );

    try {
      setUpdatingKey(key);
      setErrorBanner(null);
      await ConsentService.grantDoctorConsent({
        doctorId,
        consentType: 'MEDICAL_RECORD_SHARING',
        accessLevel: 'ALL_RECORDS',
        status: 'GRANTED',
        version: 'v1.0',
      });
      Toast.show({
        type: 'success',
        text1: 'Doctor Access Granted',
        text2: `Dr. ${doctorName} can now access your records.`,
      });
      await loadData();
    } catch (err: any) {
      setConsents(previousConsents);
      const msg = err.response?.data?.message || 'Unable to grant doctor consent. Please retry.';
      setErrorBanner(`Grant Failed: ${msg}`);
      Toast.show({
        type: 'error',
        text1: 'Grant Failed',
        text2: msg,
      });
    } finally {
      setUpdatingKey(null);
    }
  };

  const promptRevokeStandard = (type: ConsentType, title: string) => {
    const isGranted = getConsentRecord(type)?.status === 'GRANTED';
    if (!isGranted) {
      handleToggleStandardConsent(type, 'GRANT');
      return;
    }

    const message = `Remove ${title}? You'll need to re-grant this permission before the system can coordinate your appointments and access your records.`;
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (window.confirm(message)) {
        handleToggleStandardConsent(type, 'REVOKE');
      }
      return;
    }

    Alert.alert(
      'Confirm Revocation',
      message,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: () => handleToggleStandardConsent(type, 'REVOKE'),
        },
      ]
    );
  };

  const handleToggleStandardConsent = async (type: ConsentType, action: 'GRANT' | 'REVOKE') => {
    if (updatingKey === type) return; // Prevent race conditions / double toggle
    const previousConsents = [...consents];
    const newStatus = action === 'GRANT' ? 'GRANTED' : 'REVOKED';

    // 1. Optimistic update (updates existing in place, avoids generating temporary dummy records)
    setConsents((prev) => {
      const idx = prev.findIndex((c) => !c.doctorId && !c.doctor && c.consentType === type);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], status: newStatus };
        return copy;
      }
      return prev;
    });

    try {
      setUpdatingKey(type);
      setErrorBanner(null);
      const res = await ConsentService.toggleStandardConsent(type, action);
      if (res && res.id) {
        setConsents((prev) => {
          const idx = prev.findIndex((c) => !c.doctorId && !c.doctor && c.consentType === type);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = res;
            return copy;
          }
          return [...prev, res];
        });
      }
      Toast.show({
        type: action === 'GRANT' ? 'success' : 'info',
        text1: action === 'GRANT' ? 'Consent Granted' : 'Consent Revoked',
        text2: `${type.replace(/_/g, ' ')} permission is now ${action === 'GRANT' ? 'active' : 'revoked'}.`,
      });
      await loadData();
    } catch (err: any) {
      // Revert optimistic update on error
      setConsents(previousConsents);
      const msg = err.response?.data?.message || `Unable to ${action.toLowerCase()} consent`;
      setErrorBanner(`Action Failed: ${msg}. State was restored.`);
      Toast.show({
        type: 'error',
        text1: 'Action Failed',
        text2: msg,
      });
    } finally {
      setUpdatingKey(null);
    }
  };

  // General consents (not doctor-specific)
  const generalConsents = useMemo(() => {
    return consents.filter((c) => !c.doctorId && !c.doctor);
  }, [consents]);

  // Doctor-specific consents
  const doctorConsents = useMemo(() => {
    return consents.filter((c) => !!c.doctorId || !!c.doctor);
  }, [consents]);

  const getConsentRecord = (type: ConsentType) => {
    return generalConsents.find((item) => item.consentType === type);
  };

  const standardConsentOptions: {
    type: ConsentType;
    title: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    tag: string;
  }[] = [
    {
      type: 'APPOINTMENT_BOOKING',
      title: 'Appointment Booking Consent',
      subtitle: 'Permit hospital staff and scheduling system to coordinate and manage your appointments.',
      icon: 'calendar-outline',
      tag: 'Coordination',
    },
    {
      type: 'MEDICAL_RECORD_SHARING',
      title: 'General Medical Record Sharing',
      subtitle: 'Allow authorized doctors and clinical personnel to consult your past medical records.',
      icon: 'document-text-outline',
      tag: 'Clinical',
    },
    {
      type: 'PRESCRIPTION_ACCESS',
      title: 'Prescription History Access',
      subtitle: 'Enable registered physicians and pharmacy dispensaries to review prescription history.',
      icon: 'medkit-outline',
      tag: 'Pharmacy',
    },
  ];

  if (loading) {
    return (
      <LoadingIndicator
        message="Loading Privacy Preferences..."
        color="#7C3AED"
        fullScreen={true}
        variant="all"
      />
    );
  }

  return (
    <SafeAreaView style={styles.safeContainer}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />

      {/* Top Header */}
      <View style={styles.topHeader}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={20} color="#0f172a" />
        </TouchableOpacity>
        <View style={styles.headerTitleBox}>
          <View style={styles.brandIconCircle}>
            <Ionicons name="shield-checkmark" size={15} color="#ffffff" />
          </View>
          <Text style={styles.brandTitle}>
            Health<Text style={styles.brandTitleTeal}>Nexus</Text> Privacy
          </Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>

          {/* Dynamic Error Notification Banner */}
          {errorBanner && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={22} color="#dc2626" />
              <View style={{ marginLeft: 10, flex: 1 }}>
                <Text style={styles.errorTitle}>Action Incomplete</Text>
                <Text style={styles.errorMessage}>{errorBanner}</Text>
              </View>
              <TouchableOpacity onPress={() => setErrorBanner(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={18} color="#991b1b" />
              </TouchableOpacity>
            </View>
          )}

          {/* Hero Banner */}
          <View style={styles.heroBox}>
            <View style={styles.heroShieldIcon}>
              <Ionicons name="shield-checkmark-outline" size={36} color="#7c3aed" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>Sovereign Patient Privacy</Text>
              <Text style={styles.heroSubtitle}>
                Control exactly who accesses your protected health records. Every clinical inquiry requires explicit cryptographic consent.
              </Text>
            </View>
          </View>

          {/* Section 1: Doctor-Specific Record Access Header */}
          <View style={styles.sectionHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Doctor-Specific Record Access</Text>
              <Text style={styles.sectionSubtitle}>
                Individually authorize or revoke medical history sharing with specific consulting doctors.
              </Text>
            </View>
            <TouchableOpacity style={styles.authorizeButton} onPress={handleAuthorizePress} activeOpacity={0.8}>
              <Ionicons name="add" size={16} color="#ffffff" style={{ marginRight: 4 }} />
              <Text style={styles.authorizeButtonText}>Authorize</Text>
            </TouchableOpacity>
          </View>

          {/* Doctor Access Cards / Empty State */}
          {loading ? (
            <ActivityIndicator size="small" color="#7c3aed" style={{ marginVertical: 24 }} />
          ) : doctorConsents.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="shield-outline" size={44} color="#94a3b8" />
              <Text style={styles.emptyTitle}>No Doctor-Specific Overrides</Text>
              <Text style={styles.emptySubtitle}>
                Access is governed by standard settings. Click &quot;+ Authorize&quot; to explicitly grant access to an individual doctor.
              </Text>
            </View>
          ) : (
            doctorConsents.map((item, index) => {
              const isGranted = item.status === 'GRANTED';
              const docId = item.doctorId || (item.doctor as any)?.id;
              const isBusy = updatingKey === String(docId);

              const docDisplay =
                item.doctorName ||
                (item.doctor as any)?.user?.fullName ||
                ((item.doctor as any)?.user?.firstName
                  ? `${(item.doctor as any)?.user?.firstName} ${(item.doctor as any)?.user?.lastName || ''}`.trim()
                  : null) ||
                'Specialist';

              const levelDisplay = item.accessLevel || item.scope || 'ALL_RECORDS';

              return (
                <View key={item.id || index} style={styles.consentCard}>
                  <View style={styles.doctorCardIconBox}>
                    <Ionicons name="medical" size={18} color="#7c3aed" />
                  </View>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.doctorName}>Dr. {docDisplay}</Text>
                    <Text style={styles.consentDetails}>
                      Level: <Text style={{ fontWeight: '700' }}>{levelDisplay}</Text> • Status:{' '}
                      <Text style={{ fontWeight: '700', color: isGranted ? '#16a34a' : '#dc2626' }}>
                        {item.status}
                      </Text>
                    </Text>
                  </View>
                  {isGranted ? (
                    <TouchableOpacity
                      style={styles.revokeButton}
                      onPress={() => promptRevokeDoctor(docId, docDisplay)}
                      disabled={isBusy}
                      activeOpacity={0.8}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color="#dc2626" />
                      ) : (
                        <>
                          <Ionicons name="close-circle-outline" size={14} color="#dc2626" />
                          <Text style={styles.revokeButtonText}>Revoke Permission</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={styles.regrantButton}
                      onPress={() => handleRegrantDoctor(docId, docDisplay)}
                      disabled={isBusy}
                      activeOpacity={0.8}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color="#059669" />
                      ) : (
                        <>
                          <Ionicons name="checkmark-circle-outline" size={14} color="#059669" />
                          <Text style={styles.regrantButtonText}>Grant Permission</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          )}

          {/* Section 2: Standard Healthcare Consents */}
          <View style={[styles.sectionHeaderRow, { marginTop: 32 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Standard Healthcare Consents</Text>
              <Text style={styles.sectionSubtitle}>
                General permissions for appointment scheduling, hospital records, and prescription access.
              </Text>
            </View>
          </View>

          <View style={styles.standardConsentList}>
            {standardConsentOptions.map((opt) => {
              const record = getConsentRecord(opt.type);
              const isGranted = record?.status === 'GRANTED';
              const isBusy = updatingKey === opt.type;

              return (
                <View key={opt.type} style={styles.standardCard}>
                  <View style={styles.standardCardHeader}>
                    <View style={styles.standardIconBox}>
                      <Ionicons name={opt.icon} size={20} color="#0284c7" />
                    </View>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={styles.standardTitle}>{opt.title}</Text>
                        <View style={styles.standardTag}>
                          <Text style={styles.standardTagText}>{opt.tag}</Text>
                        </View>
                      </View>
                      <Text style={styles.standardSub}>{opt.subtitle}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View
                        style={[
                          styles.statusPill,
                          isGranted ? styles.statusPillGranted : styles.statusPillRevoked,
                        ]}
                      >
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: isGranted ? '#16a34a' : '#ef4444' },
                          ]}
                        />
                        <Text
                          style={[
                            styles.statusPillText,
                            { color: isGranted ? '#16a34a' : '#dc2626' },
                          ]}
                        >
                          {isGranted ? 'Granted' : 'Revoked'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.standardCardActions}>
                    <TouchableOpacity
                      style={isGranted ? styles.standardRevokeBtn : styles.standardGrantBtn}
                      onPress={() => {
                        if (isGranted) {
                          promptRevokeStandard(opt.type, opt.title);
                        } else {
                          handleToggleStandardConsent(opt.type, 'GRANT');
                        }
                      }}
                      disabled={isBusy}
                      activeOpacity={0.8}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color={isGranted ? '#dc2626' : '#ffffff'} />
                      ) : (
                        <>
                          <Ionicons
                            name={isGranted ? 'close-circle-outline' : 'checkmark-circle-outline'}
                            size={14}
                            color={isGranted ? '#dc2626' : '#ffffff'}
                          />
                          <Text style={isGranted ? styles.standardRevokeText : styles.standardGrantText}>
                            {isGranted ? 'Revoke Permission' : 'Grant Permission'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Section 3: History & Audit Log */}
          <View style={[styles.sectionHeaderRow, { marginTop: 32 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Privacy History & Audit Trail</Text>
              <Text style={styles.sectionSubtitle}>
                Immutable record of privacy grants and revocations.
              </Text>
            </View>
          </View>

          <View style={styles.auditBox}>
            {consents.length === 0 ? (
              <Text style={styles.emptyAuditText}>No consent decisions logged yet.</Text>
            ) : (
              consents.slice(0, 6).map((item, idx) => (
                <View
                  key={item.id || idx}
                  style={[
                    styles.auditRow,
                    idx === Math.min(consents.length, 6) - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View
                    style={[
                      styles.auditDot,
                      { backgroundColor: item.status === 'GRANTED' ? '#16a34a' : '#ef4444' },
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.auditTitle}>
                      {item.doctorName
                        ? `Dr. ${item.doctorName} (${item.accessLevel || item.scope || 'ALL_RECORDS'})`
                        : `${item.consentType?.replace(/_/g, ' ') || 'Healthcare Consent'}`}
                    </Text>
                    <Text style={styles.auditSub}>
                      Status: <Text style={{ fontWeight: '700' }}>{item.status}</Text>
                      {item.consentedAt
                        ? ` • ${new Date(item.consentedAt).toLocaleDateString()}`
                        : ''}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

        </Animated.View>
      </ScrollView>

      {/* Authorize Modal */}
      <Modal visible={isModalVisible} transparent animationType="slide" onRequestClose={() => setIsModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalIconBox}>
                <Ionicons name="shield-checkmark" size={20} color="#7c3aed" />
              </View>
              <Text style={styles.modalTitle}>Grant Doctor Access</Text>
            </View>

            <Text style={styles.modalSubtitle}>
              Select a certified doctor and choose the category of records you permit them to consult.
            </Text>

            <CustomSelect
              label="Select Doctor"
              options={doctors.map((d) => {
                const docName =
                  d.accountName ||
                  (d.user?.fullName
                    ? d.user.fullName
                    : d.user?.firstName
                    ? `${d.user.firstName} ${d.user.lastName || ''}`.trim()
                    : 'Specialist');
                const spec = d.specialization || 'General';
                return {
                  label: `Dr. ${docName} (${spec})`,
                  value: String(d.id),
                };
              })}
              value={selectedDoctorId}
              onValueChange={setSelectedDoctorId}
              placeholder="Choose Doctor"
            />

            <View style={{ marginTop: 12 }}>
              <CustomSelect
                label="Access Scope"
                options={[
                  { label: 'All Past Medical Records & Diagnostics', value: 'ALL_RECORDS' },
                  { label: 'Active Appointment Notes Only', value: 'APPOINTMENT_ONLY' },
                ]}
                value={accessLevel}
                onValueChange={(val: any) => setAccessLevel(val)}
                placeholder="Select Level"
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setIsModalVisible(false)}
                disabled={submitting}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, (!selectedDoctorId || submitting) && { opacity: 0.6 }]}
                onPress={handleGrantSubmit}
                disabled={submitting || !selectedDoctorId}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.confirmBtnText}>Confirm Authorization</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: { flex: 1, backgroundColor: '#f8fafc' },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#7c3aed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  brandTitleTeal: { color: '#0284c7' },
  container: { flex: 1, backgroundColor: '#f8fafc' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderLeftWidth: 4,
    borderLeftColor: '#ef4444',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorTitle: { fontSize: 13, fontWeight: '700', color: '#991b1b' },
  errorMessage: { fontSize: 12, color: '#b91c1c', marginTop: 2 },
  heroBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 20,
    gap: 12,
  },
  heroShieldIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#f3e8ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 15, fontWeight: '800', color: '#1e293b' },
  heroSubtitle: { fontSize: 12, color: '#64748b', marginTop: 3, lineHeight: 17 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  sectionSubtitle: { fontSize: 12, color: '#64748b', marginTop: 2, paddingRight: 8 },
  authorizeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7c3aed',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  authorizeButtonText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  emptyContainer: {
    alignItems: 'center',
    padding: 28,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#334155', marginTop: 8 },
  emptySubtitle: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
    paddingHorizontal: 12,
  },
  consentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
  },
  doctorCardIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f3e8ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  doctorName: { fontSize: 14, fontWeight: '700', color: '#1e293b' },
  consentDetails: { fontSize: 12, color: '#64748b', marginTop: 3 },
  revokeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  revokeButtonText: { color: '#dc2626', fontWeight: '700', fontSize: 12 },
  regrantButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  regrantButtonText: { color: '#059669', fontWeight: '700', fontSize: 12 },
  standardConsentList: { gap: 10 },
  standardCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
  },
  standardCardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  standardIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  standardTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  standardTag: { backgroundColor: '#f1f5f9', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  standardTagText: { fontSize: 10, fontWeight: '600', color: '#475569' },
  standardSub: { fontSize: 12, color: '#64748b', marginTop: 4, lineHeight: 16 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusPillGranted: { backgroundColor: '#dcfce7' },
  statusPillRevoked: { backgroundColor: '#fee2e2' },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusPillText: { fontSize: 11, fontWeight: '700' },
  standardCardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  standardRevokeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fee2e2',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  standardRevokeText: { color: '#dc2626', fontSize: 12, fontWeight: '700' },
  standardGrantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0284c7',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  standardGrantText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  auditBox: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
  },
  emptyAuditText: { fontSize: 12, color: '#94a3b8', textAlign: 'center', paddingVertical: 10 },
  auditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  auditDot: { width: 8, height: 8, borderRadius: 4 },
  auditTitle: { fontSize: 13, fontWeight: '700', color: '#1e293b' },
  auditSub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  modalHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  modalIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f3e8ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  modalSubtitle: { fontSize: 12, color: '#64748b', marginBottom: 16, lineHeight: 17 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 20, gap: 10 },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 16 },
  cancelBtnText: { color: '#64748b', fontWeight: '700', fontSize: 13 },
  confirmBtn: {
    backgroundColor: '#7c3aed',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
    minWidth: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
});
