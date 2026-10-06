import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReceptionistService } from '../../src/services/ReceptionistService';
import { clearAuth } from '../../src/storage/AuthStorage';

export default function ReceptionistHomeScreen() {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [profile, setProfile] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadProfile = async () => {
    try {
      const data = await ReceptionistService.getCurrentReceptionistProfile();
      setProfile(data);
    } catch (error: any) {
      if (error?.response?.status === 404) {
        Alert.alert(
          "Profile Missing",
          "No receptionist profile found for this account. Please complete registration.",
          [
            {
              text: "Register Now",
              onPress: () => router.replace("/receptionist/register" as any),
            },
          ]
        );
      } else {
        console.error("Failed to load receptionist profile:", error);
      }
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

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
    router.replace("/login" as any);
  };

  // Responsive Grid Calculation
  const isCompact = windowWidth < 360;
  const isTablet = windowWidth >= 680;
  const actionCardWidth = isCompact ? "100%" : isTablet ? "23.5%" : "48%";

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle} numberOfLines={1}>HealthNexus</Text>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/patient/notifications' as any)}
          >
            <Ionicons name="notifications-outline" size={22} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.7}>
            <Ionicons name="log-out-outline" size={18} color="#dc2626" />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 80 + insets.bottom },
        ]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            {profile?.profileImageUrl ? (
              <Image source={{ uri: profile.profileImageUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.defaultAvatar]}>
                <Ionicons name="person" size={28} color="#0284c7" />
              </View>
            )}
            <View style={styles.onlineIndicator} />
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.welcomeText}>Good Morning,</Text>
            <Text style={styles.nameText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              {profile?.fullName || profile?.username || 'Receptionist'}
            </Text>
            <Text style={styles.roleText} numberOfLines={1}>
              Receptionist • {profile?.hospitalName || 'Facility'}
            </Text>
          </View>
        </View>

        {/* Quick Actions Grid */}
        <View style={styles.quickActionsGrid}>
          <TouchableOpacity
            style={[styles.actionCard, { width: actionCardWidth }]}
            onPress={() => router.push('/receptionist/appointments' as any)}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="calendar-clock" size={26} color="#0284c7" />
            <Text style={styles.actionText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              Appointments
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, { width: actionCardWidth }]}
            onPress={() => router.push('/receptionist/queue' as any)}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="format-list-numbered" size={26} color="#0284c7" />
            <Text style={styles.actionText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              Queue
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, { width: actionCardWidth }]}
            onPress={() => router.push('/receptionist/check-in' as any)}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="account-check" size={26} color="#0284c7" />
            <Text style={styles.actionText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              Check-In
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, { width: actionCardWidth }]}
            onPress={() => router.push('/receptionist/edit-profile' as any)}
            activeOpacity={0.7}
          >
            <Ionicons name="person-outline" size={26} color="#0284c7" />
            <Text style={styles.actionText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              Profile
            </Text>
          </TouchableOpacity>
        </View>

        {/* Profile Completion Warning */}
        {profile && profile.isProfileComplete === false && (
          <TouchableOpacity
            style={styles.completeProfileBanner}
            onPress={() => router.push('/receptionist/edit-profile' as any)}
            activeOpacity={0.8}
          >
            <Ionicons name="alert-circle-outline" size={22} color="#b45309" />
            <View style={styles.completeProfileTextContainer}>
              <Text style={styles.completeProfileTitle} numberOfLines={1}>Complete Your Profile</Text>
              <Text style={styles.completeProfileSubtitle} numberOfLines={2}>Tap to finish your staff credentials setup.</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#b45309" />
          </TouchableOpacity>
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle} numberOfLines={1}>Today's Operations</Text>
        </View>
        <View style={styles.placeholderBox}>
          <Text style={styles.placeholderText}>Queue active and synchronized with hospital database.</Text>
        </View>
      </ScrollView>

      {/* Fixed Bottom Navigation Bar */}
      <View style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, 4), height: 60 + Math.max(insets.bottom, 0) }]}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/home' as any)}>
          <Ionicons name="home" size={22} color="#0284c7" />
          <Text style={[styles.navText, styles.activeNavText]}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/appointments' as any)}>
          <Ionicons name="calendar-outline" size={22} color="#64748b" />
          <Text style={styles.navText}>Appointments</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/patients' as any)}>
          <Ionicons name="people-outline" size={22} color="#64748b" />
          <Text style={styles.navText}>Patients</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/receptionist/more' as any)}>
          <Ionicons name="menu" size={22} color="#64748b" />
          <Text style={styles.navText}>More</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#0284c7', flexShrink: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn: { padding: 6 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fee2e2', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, gap: 4 },
  logoutText: { color: '#dc2626', fontSize: 12, fontWeight: '600' },
  scrollContent: { padding: 16 },
  profileCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  avatarContainer: { position: 'relative', marginRight: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  defaultAvatar: { backgroundColor: '#e0f2fe', justifyContent: 'center', alignItems: 'center' },
  onlineIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22c55e',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  profileInfo: { flex: 1, flexShrink: 1 },
  welcomeText: { fontSize: 12, color: '#64748b' },
  nameText: { fontSize: 16, fontWeight: 'bold', color: '#1e293b', marginVertical: 2 },
  roleText: { fontSize: 11, color: '#0284c7', fontWeight: '600' },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: 16,
  },
  actionCard: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    gap: 6,
    minHeight: 90,
  },
  actionText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  completeProfileBanner: {
    flexDirection: 'row',
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 16,
  },
  completeProfileTextContainer: { flex: 1, marginLeft: 10, flexShrink: 1 },
  completeProfileTitle: { fontSize: 13, fontWeight: 'bold', color: '#b45309' },
  completeProfileSubtitle: { fontSize: 11, color: '#d97706' },
  sectionHeader: { marginBottom: 8 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
  placeholderBox: {
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    alignItems: 'center',
  },
  placeholderText: { color: '#64748b', fontSize: 12, textAlign: 'center' },
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  navItem: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  navText: { fontSize: 10, color: '#64748b', marginTop: 2 },
  activeNavText: { color: '#0284c7', fontWeight: 'bold' },
});