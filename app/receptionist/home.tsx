import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useFocusEffect } from 'expo-router';
import { useEffect, useState, useCallback } from 'react';

import {
  Alert,
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { ReceptionistService, createReceptionistProfile } from '../../src/services/ReceptionistService';
import { clearAuth, setSelectedHospitalId, getUserProfilePic, saveUserProfilePic, getUserSession, clearSelectedHospitalId } from '../../src/storage/AuthStorage';
import ImageCropperModal from '../../src/components/modals/ImageCropperModal';
import { NotificationBell } from '../../src/components/ui/NotificationBell';
import CustomInput from '../../src/components/inputs/CustomInput';
import CustomSelect from '../../src/components/inputs/CustomSelect';
import { getPublicHospitals, HospitalResponse } from '../../src/services/HospitalService';
import { getPublicDepartmentsByHospital, DepartmentResponse } from '../../src/services/DepartmentService';
import LoadingIndicator from '../../src/components/ui/LoadingIndicator';
import FloatingChatWidget from '../../src/components/ui/FloatingChatWidget';

export default function ReceptionistHomeScreen() {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [sessionUser, setSessionUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [rawSelectedImage, setRawSelectedImage] = useState<string | null>(null);
  const [cropperVisible, setCropperVisible] = useState(false);

  // Profile onboarding state
  const [needsProfile, setNeedsProfile] = useState(false);
  const [hospitals, setHospitals] = useState<HospitalResponse[]>([]);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [selectedHospitalId, setSelectedHospitalIdState] = useState("");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [shift, setShift] = useState("MORNING");
  const [joiningDate, setJoiningDate] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const handlePickImage = () => {
    if (Platform.OS === "web") {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.onchange = (e: any) => {
        const file = e.target?.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            if (event.target?.result) {
              setRawSelectedImage(event.target.result as string);
              setCropperVisible(true);
            }
          };
          reader.readAsDataURL(file);
        }
      };
      input.click();
    } else {
      Alert.alert("Select Profile Picture", "Upload profile picture on Web.");
    }
  };

  const handleCropComplete = async (croppedDataUrl: string) => {
    setAvatarUri(croppedDataUrl);
    setCropperVisible(false);
    setRawSelectedImage(null);

    try {
      const session = await getUserSession();
      const accountId = profile?.accountId || session?.id || session?.userId;
      if (accountId) {
        await saveUserProfilePic(accountId, croppedDataUrl);
      }
      Toast.show({
        type: "success",
        text1: "Profile Photo Updated",
        text2: "Your new profile picture has been saved!",
      });
    } catch (err) {
      console.warn("Could not persist profile picture:", err);
    }
  };

  const loadProfile = async () => {
    try {
      const session = await getUserSession();
      setSessionUser(session);

      try {
        const data = await ReceptionistService.getCurrentReceptionistProfile();
        setProfile(data);
        setNeedsProfile(false);
        if (data?.hospitalId) {
          await setSelectedHospitalId(data.hospitalId);
        }

        const accountId = data?.accountId || session?.id || session?.userId;
        let pic = data?.profileImageUrl || data?.profileImage || (data as any)?.profilePic || session?.profileImage || null;
        if (!pic && accountId) {
          pic = await getUserProfilePic(accountId);
        }
        setAvatarUri(pic || null);
        return;
      } catch (err: any) {
        if (err?.response?.status !== 404) {
          throw err;
        }

        // 404 means the receptionist account exists but has not completed their hospital & employee profile yet.
        await clearSelectedHospitalId();
        setProfile(null);
        setNeedsProfile(true);

        const publicHospitals = await getPublicHospitals();
        const availableHospitals: HospitalResponse[] = publicHospitals.map((h) => ({
          id: h.id,
          hospitalName: h.hospitalName,
          hospitalCode: h.hospitalCode,
          city: h.city,
          state: h.state,
          hospitalType: h.hospitalType as any,
        }));
        setHospitals(availableHospitals);
        setSelectedHospitalIdState("");
        setSelectedDepartmentId("");
        setDepartments([]);
      }
    } catch (error: any) {
      console.error("Failed to load receptionist profile:", error);
      Toast.show({
        type: "error",
        text1: "Dashboard Error",
        text2: error?.response?.data?.message || error?.message || "Failed to load receptionist profile.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const fetchDepts = async () => {
      if (!selectedHospitalId) {
        setDepartments([]);
        setSelectedDepartmentId("");
        return;
      }

      try {
        const depts = await getPublicDepartmentsByHospital(selectedHospitalId);
        if (!active) return;
        setDepartments(depts);
        setSelectedDepartmentId("");
      } catch (error) {
        if (!active) return;
        setDepartments([]);
        setSelectedDepartmentId("");
        Toast.show({
          type: "error",
          text1: "Unable to load departments",
          text2: "Please verify the selected hospital.",
        });
      }
    };

    void fetchDepts();

    return () => {
      active = false;
    };
  }, [selectedHospitalId]);

  const handleSaveProfile = async () => {
    if (!selectedHospitalId) {
      Toast.show({ type: "error", text1: "Validation", text2: "Please select a hospital." });
      return;
    }
    if (!selectedDepartmentId) {
      Toast.show({ type: "error", text1: "Validation", text2: "Please select a department." });
      return;
    }
    if (!employeeCode.trim()) {
      Toast.show({ type: "error", text1: "Validation", text2: "Employee code is required." });
      return;
    }
    if (!joiningDate.trim()) {
      Toast.show({ type: "error", text1: "Validation", text2: "Joining date is required (YYYY-MM-DD)." });
      return;
    }

    try {
      setSavingProfile(true);
      const session = sessionUser || (await getUserSession());
      const accountId = session?.id || session?.userId;
      if (!accountId) {
        throw new Error("User session expired. Please sign in again.");
      }

      let dateFormatted = joiningDate.trim();
      if (dateFormatted.includes("-")) {
        const parts = dateFormatted.split("-");
        if (parts.length === 3) {
          dateFormatted = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
        }
      }

      await setSelectedHospitalId(selectedHospitalId);

      const created = await createReceptionistProfile({
        accountId,
        hospitalId: selectedHospitalId,
        departmentId: selectedDepartmentId,
        employeeCode: employeeCode.trim(),
        shift: shift || "MORNING",
        joiningDate: dateFormatted,
      });

      if (created.hospitalId) {
        await setSelectedHospitalId(created.hospitalId);
      }

      Toast.show({
        type: "success",
        text1: "Profile Completed!",
        text2: "Welcome to your Receptionist Dashboard.",
      });

      setNeedsProfile(false);
      await loadProfile();
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Failed to Complete Profile",
        text2: err?.response?.data?.message || err?.message || "Could not save receptionist profile.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProfile();
    setRefreshing(false);
  };

  const handleLogout = async () => {
    try {
      await clearAuth();
    } catch (e) {
      console.warn("Error during logout clearAuth:", e);
    }
    router.replace("/login?role=receptionist" as any);
  };

  const isCompact = windowWidth < 360;
  const isTablet = windowWidth >= 680;
  const actionCardWidth = isCompact ? "100%" : isTablet ? "23.5%" : "48%";

  if (loading) {
    return (
      <LoadingIndicator
        message="Loading Receptionist Console..."
        color="#D97706"
        fullScreen
        variant="all"
      />
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Navbar */}
      <View style={styles.header}>
        <View style={styles.navLeft}>
          <View style={styles.navLogoBadge}>
            <Ionicons name="pulse" size={22} color="#FFFFFF" />
          </View>
          <View>
            <View style={{ flexDirection: "row", alignItems: "baseline" }}>
              <Text style={styles.navLogoTextBold}>Health</Text>
              <Text style={styles.navLogoTextBlue}>Nexus</Text>
            </View>
            <Text style={styles.navSubtext}>Reception Desk Console</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <NotificationBell portalRole="receptionist" size={22} color="#475569" />
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
            <Ionicons name="log-out-outline" size={18} color="#EF4444" />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 85 + insets.bottom },
        ]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0284C7" />}
        showsVerticalScrollIndicator={false}
      >
        {needsProfile ? (
          <View style={styles.onboardingCard}>
            <View style={styles.onboardingBadge}>
              <Ionicons name="id-card-outline" size={14} color="#0284C7" />
              <Text style={styles.onboardingBadgeText}>RECEPTIONIST ONBOARDING</Text>
            </View>

            <Text style={styles.onboardingTitle}>Complete Front Desk Profile</Text>
            <Text style={styles.onboardingSubtitle}>
              Please select your designated hospital and department to access the reception desk.
            </Text>

            <View style={styles.formSection}>
              <CustomSelect
                label="Select Hospital *"
                value={selectedHospitalId}
                placeholder="Choose Hospital"
                options={hospitals.map((h) => ({
                  label: h.hospitalName,
                  value: h.id,
                }))}
                onValueChange={(val) => {
                  setSelectedHospitalIdState(val);
                  setSelectedDepartmentId("");
                  setDepartments([]);
                }}
              />

              <CustomSelect
                label="Select Department *"
                value={selectedDepartmentId}
                placeholder="Choose Department"
                disabled={!selectedHospitalId}
                options={departments.map((d) => ({
                  label: d.departmentName,
                  value: d.id,
                }))}
                onValueChange={(val) => setSelectedDepartmentId(val)}
              />

              <CustomInput
                label="Employee Code *"
                placeholder="e.g. REC-101"
                value={employeeCode}
                onChangeText={setEmployeeCode}
                darkTheme={false}
              />

              <CustomSelect
                label="Shift Duty *"
                value={shift}
                placeholder="Select Shift"
                options={[
                  { label: "Morning Shift (08:00 am - 04:00 pm)", value: "MORNING" },
                  { label: "Afternoon Shift (04:00 pm - 12:00 am)", value: "AFTERNOON" },
                  { label: "Night Shift (12:00 am - 08:00 am)", value: "NIGHT" },
                ]}
                onValueChange={(val) => setShift(val)}
              />

              <CustomInput
                label="Joining Date (YYYY-MM-DD) *"
                placeholder="e.g. 2026-01-15"
                value={joiningDate}
                onChangeText={setJoiningDate}
                darkTheme={false}
              />

              <TouchableOpacity
                style={[styles.saveProfileBtn, savingProfile && { opacity: 0.7 }]}
                onPress={handleSaveProfile}
                disabled={savingProfile}
                activeOpacity={0.85}
              >
                <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.saveProfileBtnText}>
                  {savingProfile ? "Saving Profile..." : "Complete Setup & Launch Desk"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <>
        {/* Receptionist Hero Card Matching Reference Design */}
        <View style={styles.heroBannerCard}>
          {/* Background decorative soft shapes */}
          <View style={styles.heroDecoCircle} />
          
          <View style={styles.heroBannerContent}>
            <View style={styles.heroLeftCol}>
              <View style={styles.heroBadgePill}>
                <Ionicons name="shield-checkmark" size={13} color="#059669" />
                <Text style={styles.heroBadgePillText}>Front Desk Verified</Text>
              </View>

              <Text style={styles.welcomeText}>Good Morning,</Text>
              <Text style={styles.nameText} numberOfLines={1}>
                {profile?.fullName || profile?.username || 'Receptionist'}
              </Text>
              
              <Text style={styles.heroDescText} numberOfLines={2}>
                Manage patient check-ins, registration, and queue allocations.
              </Text>

              <View style={styles.staffBadgeRow}>
                <Ionicons name="person" size={12} color="#6366F1" />
                <Text style={styles.staffBadgeText}>
                  #{profile?.employeeCode || "REC-101"}
                </Text>
              </View>
            </View>

            {/* Right side avatar circle & Better Care Together */}
            <View style={styles.heroRightCol}>
              <TouchableOpacity
                style={styles.avatarOuterCircle}
                onPress={handlePickImage}
                activeOpacity={0.8}
              >
                {avatarUri || profile?.profileImageUrl || profile?.profileImage ? (
                  <Image source={{ uri: avatarUri || profile?.profileImageUrl || profile?.profileImage }} style={styles.avatarImg} />
                ) : (
                  <Image 
                    source={require("../../src/assets/images/receptionist_illustration.jpg")} 
                    style={styles.avatarImg} 
                  />
                )}
                <View style={styles.heroCameraBadge}>
                  <Ionicons name="camera" size={11} color="#FFFFFF" />
                </View>
              </TouchableOpacity>
              
              <View style={styles.taglineBox}>
                <Text style={styles.taglineText}>Better Care</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  <Text style={styles.taglineText}>Together</Text>
                  <Ionicons name="heart-outline" size={11} color="#6366F1" />
                </View>
                <View style={styles.taglineUnderline} />
              </View>
            </View>
          </View>
        </View>

        {/* Quick Operations Section Header */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Front Desk Quick Actions</Text>
          <Text style={styles.sectionSubtitle}>Select an operational task</Text>
        </View>

        {/* Quick Actions Grid with Chevron right arrow matching reference */}
        <View style={styles.quickActionsGrid}>
          <TouchableOpacity
            style={[styles.actionCard, { width: actionCardWidth }]}
            onPress={() => router.push('/receptionist/appointments' as any)}
            activeOpacity={0.8}
          >
            <View style={styles.actionCardRow}>
              <View style={[styles.actionIconBox, { backgroundColor: "#EFF6FF" }]}>
                <Ionicons name="calendar" size={22} color="#0284C7" />
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </View>
            <Text style={styles.actionText} numberOfLines={1}>
              Appointments
            </Text>
            <Text style={styles.actionSubtext}>View & Schedule</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, { width: actionCardWidth }]}
            onPress={() => router.push('/receptionist/queue' as any)}
            activeOpacity={0.8}
          >
            <View style={styles.actionCardRow}>
              <View style={[styles.actionIconBox, { backgroundColor: "#E6FFFA" }]}>
                <MaterialCommunityIcons name="format-list-numbered" size={22} color="#0D9488" />
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </View>
            <Text style={styles.actionText} numberOfLines={1}>
              Queue
            </Text>
            <Text style={styles.actionSubtext}>Tokens & Calls</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, { width: actionCardWidth }]}
            onPress={() => router.push('/receptionist/check-in' as any)}
            activeOpacity={0.8}
          >
            <View style={styles.actionCardRow}>
              <View style={[styles.actionIconBox, { backgroundColor: "#F3E8FF" }]}>
                <MaterialCommunityIcons name="account-plus-outline" size={22} color="#7C3AED" />
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </View>
            <Text style={styles.actionText} numberOfLines={1}>
              Check-In
            </Text>
            <Text style={styles.actionSubtext}>Patient Arrival</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, { width: actionCardWidth }]}
            onPress={() => router.push('/receptionist/edit-profile' as any)}
            activeOpacity={0.8}
          >
            <View style={styles.actionCardRow}>
              <View style={[styles.actionIconBox, { backgroundColor: "#FCE7F3" }]}>
                <Ionicons name="person-outline" size={22} color="#DB2777" />
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </View>
            <Text style={styles.actionText} numberOfLines={1}>
              Profile
            </Text>
            <Text style={styles.actionSubtext}>Staff Account</Text>
          </TouchableOpacity>
        </View>

        {/* Profile Completion Warning */}
        {profile && profile.isProfileComplete === false && (
          <TouchableOpacity
            style={styles.completeProfileBanner}
            onPress={() => router.push('/receptionist/edit-profile' as any)}
            activeOpacity={0.8}
          >
            <View style={styles.warningIconBadge}>
              <Ionicons name="alert" size={16} color="#D97706" />
            </View>
            <View style={styles.completeProfileTextContainer}>
              <Text style={styles.completeProfileTitle} numberOfLines={1}>Complete Your Profile</Text>
              <Text style={styles.completeProfileSubtitle} numberOfLines={2}>Tap to finish your staff credentials setup.</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#D97706" />
          </TouchableOpacity>
        )}

        {/* Operational Status Section */}
        <View style={styles.statusSectionHeader}>
          <Text style={styles.sectionTitle} numberOfLines={1}>Today’s Operations Status</Text>
        </View>
        <View style={styles.placeholderBox}>
          <View style={styles.statusCheckIcon}>
            <Ionicons name="checkmark" size={18} color="#FFFFFF" />
          </View>
          <View style={styles.statusDivider} />
          <View style={styles.statusTextContainer}>
            <Text style={styles.placeholderStatusBadge}>Active & Synchronized</Text>
            <Text style={styles.placeholderText}>
              Front desk live queues, token generations, and appointment schedules are synchronized with hospital database.
            </Text>
          </View>
        </View>
          </>
        )}
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, 4), height: 58 + Math.max(insets.bottom, 0) }]}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/home' as any)} activeOpacity={0.8}>
          <Ionicons name="home" size={22} color="#06B6D4" />
          <Text style={[styles.navText, styles.activeNavText]}>Home</Text>
          <View style={styles.activeTabIndicator} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/appointments' as any)} activeOpacity={0.8}>
          <Ionicons name="calendar-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>Appointments</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/patients' as any)} activeOpacity={0.8}>
          <Ionicons name="people-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>Patients</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/more' as any)} activeOpacity={0.8}>
          <Ionicons name="menu-outline" size={22} color="#64748B" />
          <Text style={styles.navText}>More</Text>
        </TouchableOpacity>
      </View>

      <ImageCropperModal
        visible={cropperVisible}
        imageUri={rawSelectedImage}
        onCancel={() => {
          setCropperVisible(false);
          setRawSelectedImage(null);
        }}
        onCropComplete={handleCropComplete}
      />

      <FloatingChatWidget bottomOffset={70} />
      <Toast />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  onboardingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  onboardingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0F9FF',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginBottom: 10,
  },
  onboardingBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0284C7',
    letterSpacing: 0.6,
  },
  onboardingTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  onboardingSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 20,
    lineHeight: 18,
  },
  formSection: {
    gap: 14,
  },
  saveProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0284C7',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  saveProfileBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  heroCameraBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0284C7',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  navLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  navLogoBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E7FF',
  },
  navLogoTextBold: { fontSize: 20, fontWeight: '800', color: '#0F172A', letterSpacing: -0.3 },
  navLogoTextBlue: { fontSize: 20, fontWeight: '800', color: '#4F46E5', letterSpacing: -0.3 },
  navSubtext: { fontSize: 11.5, color: '#64748B', fontWeight: '600', marginTop: -2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  navBadge: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EF4444',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FFE4E6',
    gap: 6,
  },
  logoutText: { color: '#E11D48', fontSize: 13, fontWeight: '700' },
  scrollContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 85 },
  
  // Hero Banner matching clean screenshot design
  heroBannerCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#EDF2F7',
    position: 'relative',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  heroDecoCircle: {
    position: 'absolute',
    right: -20,
    top: -20,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: '#EEF2FF',
    opacity: 0.7,
  },
  heroBannerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
  },
  heroLeftCol: {
    flex: 1,
    paddingRight: 10,
  },
  heroBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  heroBadgePillText: { fontSize: 11, fontWeight: '700', color: '#15803D' },
  welcomeText: { fontSize: 13, color: '#475569', fontWeight: '600' },
  nameText: { fontSize: 24, fontWeight: '800', color: '#0F172A', marginTop: 1, marginBottom: 4 },
  heroDescText: { fontSize: 12, color: '#64748B', lineHeight: 17, marginBottom: 10 },
  staffBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  staffBadgeText: { color: '#4F46E5', fontSize: 11.5, fontWeight: '700' },

  heroRightCol: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 6,
  },
  avatarOuterCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#FFFFFF',
    padding: 3,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 38,
    backgroundColor: '#E0E7FF',
  },
  taglineBox: {
    marginTop: 8,
    alignItems: 'center',
  },
  taglineText: {
    fontSize: 10.5,
    fontStyle: 'italic',
    color: '#6366F1',
    fontWeight: '700',
  },
  taglineUnderline: {
    width: 44,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#6366F1',
    marginTop: 2,
    opacity: 0.6,
  },

  // Section Headers
  sectionHeaderRow: { marginBottom: 12 },
  statusSectionHeader: { marginTop: 4, marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  sectionSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },

  // Quick Action Grid
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: 18,
  },
  actionCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    minHeight: 105,
    justifyContent: 'space-between',
  },
  actionCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionIconBox: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  actionText: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  actionSubtext: { fontSize: 11, color: '#64748B', marginTop: 2 },

  // Complete Profile Warning
  completeProfileBanner: {
    flexDirection: 'row',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 16,
  },
  warningIconBadge: { width: 30, height: 30, borderRadius: 8, backgroundColor: '#FEF3C7', justifyContent: 'center', alignItems: 'center' },
  completeProfileTextContainer: { flex: 1, marginLeft: 10, flexShrink: 1 },
  completeProfileTitle: { fontSize: 13, fontWeight: '700', color: '#92400E' },
  completeProfileSubtitle: { fontSize: 11, color: '#B45309', marginTop: 1 },

  // Placeholder Operation Box matching screenshot
  placeholderBox: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  statusCheckIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#E2E8F0',
  },
  statusTextContainer: { flex: 1 },
  placeholderStatusBadge: { fontSize: 13, fontWeight: '700', color: '#047857', marginBottom: 2 },
  placeholderText: { color: '#64748B', fontSize: 11.5, lineHeight: 16 },

  // Bottom Navigation matching screenshot
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    marginHorizontal: 16,
    marginBottom: '4%',
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.7)',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 10,
  },
  navItem: { alignItems: 'center', justifyContent: 'center', flex: 1, paddingVertical: 4 },
  navText: { fontSize: 11, color: '#64748B', marginTop: 2, fontWeight: '600' },
  activeNavText: { color: '#06B6D4', fontWeight: '700' },
  activeTabIndicator: { width: 32, height: 2.5, borderRadius: 1.5, backgroundColor: '#06B6D4', marginTop: 3 },
});