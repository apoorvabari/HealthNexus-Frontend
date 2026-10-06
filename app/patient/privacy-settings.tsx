import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";

import {
  ConsentResponse,
  ConsentType,
  getMyConsents,
  revokeConsent,
  updateConsent,
} from "../../src/services/ConsentService";

export default function PrivacySettingsScreen() {
  const router = useRouter();
  const [consents, setConsents] = useState<ConsentResponse[]>([]);
  const [loadingConsents, setLoadingConsents] = useState(false);
  const [updatingType, setUpdatingType] = useState<string | null>(null);

  // Entrance Animations
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [slideAnim] = useState(() => new Animated.Value(25));

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/patient/home");
    }
  };

  const loadConsents = async () => {
    try {
      setLoadingConsents(true);
      const res = await getMyConsents();
      setConsents(res);
    } catch {
      setConsents([]);
    } finally {
      setLoadingConsents(false);
    }
  };

  useEffect(() => {
    void loadConsents();

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const isConsentGranted = (type: ConsentType) => {
    const c = consents.find((item) => item.consentType === type);
    return c?.status === "GRANTED";
  };

  const handleRevokeConsent = async (type: ConsentType) => {
    try {
      setUpdatingType(type);
      await revokeConsent(type);
      Toast.show({
        type: "info",
        text1: "Consent Revoked",
        text2: `${type.replace(/_/g, " ")} permission has been revoked.`,
      });
      await loadConsents();
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Action Failed",
        text2: err?.response?.data?.message || err?.message || "Unable to revoke consent.",
      });
    } finally {
      setUpdatingType(null);
    }
  };

  const handleGrantConsent = async (type: ConsentType) => {
    try {
      setUpdatingType(type);
      await updateConsent({ consentType: type, status: "GRANTED" });
      Toast.show({
        type: "success",
        text1: "Consent Granted",
        text2: `${type.replace(/_/g, " ")} permission is active.`,
      });
      await loadConsents();
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Action Failed",
        text2: err?.response?.data?.message || err?.message || "Unable to grant consent.",
      });
    } finally {
      setUpdatingType(null);
    }
  };

  const consentOptions: { type: ConsentType; title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    {
      type: "APPOINTMENT_BOOKING",
      title: "Appointment Booking",
      subtitle: "Allow healthcare coordination and appointment processing",
      icon: "calendar-outline",
    },
    {
      type: "MEDICAL_RECORD_SHARING",
      title: "Medical Records Sharing",
      subtitle: "Share digital medical records with consulting hospital staff & doctors",
      icon: "document-text-outline",
    },
    {
      type: "PRESCRIPTION_ACCESS",
      title: "Prescriptions Access",
      subtitle: "Allow registered pharmacies and doctors to view prescription history",
      icon: "medkit-outline",
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#EBF4FE" />
      <LinearGradient colors={["#EBF4FE", "#F4F8FE", "#F5EEFF"]} style={styles.gradient}>
        
        {/* Top Header Bar */}
        <View style={styles.topHeader}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton} activeOpacity={0.8}>
            <Ionicons name="arrow-back" size={20} color="#0F172A" />
          </TouchableOpacity>
          <View style={styles.headerBrandRow}>
            <View style={styles.brandIconCircle}>
              <Ionicons name="medical" size={16} color="#FFFFFF" />
            </View>
            <Text style={styles.brandTitle}>Health<Text style={styles.brandTitleTeal}>Nexus</Text></Text>
          </View>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
            <Text style={styles.pageMainTitle}>Privacy & Consents</Text>

            {/* Hero Shield Banner */}
            <View style={styles.heroCard}>
              <LinearGradient colors={["#FFFFFF", "#F0F7FF"]} style={styles.heroCardGradient}>
                <View style={styles.heroContentRow}>
                  <View style={styles.heroShieldBox}>
                    <Ionicons name="shield-checkmark" size={40} color="#0D9488" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.heroTitle}>Your Privacy{"\n"}Matters</Text>
                    <Text style={styles.heroSub}>
                      We value your trust. Manage how your data is shared and who can access your information.
                    </Text>
                  </View>
                </View>
              </LinearGradient>
            </View>

            {/* Active Consent Controls Section Header */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderIconBox}>
                <Ionicons name="medical" size={18} color="#0D9488" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionHeaderTitle}>Active Consent Controls</Text>
                <Text style={styles.sectionHeaderSub}>Manage your data sharing permissions and consents for medical services.</Text>
              </View>
            </View>

            {loadingConsents ? (
              <ActivityIndicator size="large" color="#0D9488" style={{ marginVertical: 30 }} />
            ) : (
              <View style={styles.consentList}>
                {consentOptions.map((opt) => {
                  const granted = isConsentGranted(opt.type);
                  const isBusy = updatingType === opt.type;

                  return (
                    <View key={opt.type} style={styles.consentCardRow}>
                      <View style={styles.consentHeaderRow}>
                        <View style={styles.consentIconBox}>
                          <Ionicons name={opt.icon} size={20} color="#7C3AED" />
                        </View>
                        
                        <View style={{ flex: 1, paddingRight: 6 }}>
                          <Text style={styles.consentTitle}>{opt.title}</Text>
                          <Text style={styles.consentSub}>{opt.subtitle}</Text>
                        </View>

                        {/* Status Indicator Badge */}
                        <View style={[styles.statusBadge, granted ? styles.statusBadgeGranted : styles.statusBadgeRevoked]}>
                          <View style={[styles.statusDot, { backgroundColor: granted ? "#10B981" : "#EF4444" }]} />
                          <Text style={[styles.statusBadgeText, { color: granted ? "#059669" : "#DC2626" }]}>
                            {granted ? "Granted" : "Revoked"}
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color="#94A3B8" style={{ marginLeft: 2 }} />
                      </View>

                      {/* Interactive Action Buttons Side by Side */}
                      <View style={styles.consentActionRow}>
                        <TouchableOpacity
                          style={[
                            styles.actionPillBtn,
                            !granted ? styles.revokedBtnActive : styles.revokedBtnInactive
                          ]}
                          onPress={() => handleRevokeConsent(opt.type)}
                          disabled={isBusy || !granted}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="refresh-outline" size={14} color="#E11D48" />
                          <Text style={styles.revokedTextActive}>Revoke</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.actionPillBtn,
                            granted ? styles.grantBtnActive : styles.grantBtnInactive
                          ]}
                          onPress={() => handleGrantConsent(opt.type)}
                          disabled={isBusy || granted}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="checkmark-circle" size={16} color={granted ? "#0D9488" : "#0D9488"} />
                          <Text style={granted ? styles.grantTextActive : styles.grantTextInactive}>Grant</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </Animated.View>
        </ScrollView>

        {/* Bottom Navigation Tab Bar matching visual standard */}
        <View style={styles.bottomTabBar}>
          <TouchableOpacity style={styles.tabItem} onPress={() => router.replace("/patient/home")}>
            <Ionicons name="home-outline" size={22} color="#94A3B8" />
            <Text style={styles.tabLabel}>Home</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => router.replace("/patient/home")}>
            <Ionicons name="calendar-outline" size={22} color="#94A3B8" />
            <Text style={styles.tabLabel}>Appointments</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => router.replace("/patient/home")}>
            <Ionicons name="document-text-outline" size={22} color="#94A3B8" />
            <Text style={styles.tabLabel}>Records</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => {}}>
            <Ionicons name="shield" size={22} color="#0D9488" />
            <Text style={[styles.tabLabel, styles.tabLabelActive]}>Privacy</Text>
            <View style={styles.tabActiveIndicator} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={() => router.replace("/patient/home")}>
            <Ionicons name="person-outline" size={22} color="#94A3B8" />
            <Text style={styles.tabLabel}>Profile</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
      <Toast />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EBF4FE" },
  gradient: { flex: 1 },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "transparent",
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  headerBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  brandIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#0D9488",
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0F172A",
  },
  brandTitleTeal: {
    color: "#0D9488",
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 90,
    maxWidth: 600,
    alignSelf: "center",
    width: "100%",
  },
  pageMainTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 16,
    textAlign: "center",
    letterSpacing: -0.3,
  },

  // Hero Card Banner
  heroCard: {
    borderRadius: 24,
    overflow: "hidden",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.8)",
    shadowColor: "#0D9488",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
  heroCardGradient: {
    padding: 20,
  },
  heroContentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  heroShieldBox: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: "#E6F4F1",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
    lineHeight: 24,
  },
  heroSub: {
    fontSize: 12,
    color: "#64748B",
    lineHeight: 18,
  },

  // Section Header Row
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  sectionHeaderIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "#CCFBF1",
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeaderTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  sectionHeaderSub: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 1,
  },

  // Consent Card Rows
  consentList: {
    gap: 14,
  },
  consentCardRow: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  consentHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  consentIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F3E8FF",
    alignItems: "center",
    justifyContent: "center",
  },
  consentTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0F172A",
  },
  consentSub: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
    lineHeight: 17,
  },

  // Status Badges
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeGranted: {
    backgroundColor: "#DCFCE7",
  },
  statusBadgeRevoked: {
    backgroundColor: "#FEE2E2",
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },

  // Action Buttons Group
  consentActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  actionPillBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  revokedBtnActive: {
    backgroundColor: "#FFF1F2",
    borderColor: "#FECDD3",
  },
  revokedBtnInactive: {
    backgroundColor: "#FFF1F2",
    borderColor: "#FECDD3",
  },
  revokedTextActive: {
    fontSize: 13,
    fontWeight: "700",
    color: "#E11D48",
  },
  revokedTextInactive: {
    fontSize: 13,
    fontWeight: "700",
    color: "#E11D48",
  },
  grantBtnActive: {
    backgroundColor: "#0D9488",
    borderColor: "#0F766E",
    shadowColor: "#0D9488",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  grantBtnInactive: {
    backgroundColor: "#FFFFFF",
    borderColor: "#CBD5E1",
  },
  grantTextActive: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  grantTextInactive: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },

  // Bottom Navigation Bar
  bottomTabBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 64,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 10,
  },
  tabItem: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    position: "relative",
    height: "100%",
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#94A3B8",
    marginTop: 2,
  },
  tabLabelActive: {
    color: "#0D9488",
    fontWeight: "700",
  },
  tabActiveIndicator: {
    position: "absolute",
    bottom: 0,
    width: 24,
    height: 3,
    backgroundColor: "#0D9488",
    borderRadius: 1.5,
  },
});
