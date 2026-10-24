import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { NotificationService } from '../../services/NotificationService';

interface NotificationBellProps {
  color?: string;
  size?: number;
  portalRole?: 'patient' | 'doctor' | 'admin' | 'receptionist';
  style?: StyleProp<ViewStyle>;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  color = '#0f172a',
  size = 24,
  portalRole = 'patient',
  style,
}) => {
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const isFetchingRef = React.useRef(false);

  useEffect(() => {
    let isMounted = true;

    const fetchCount = async () => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;
      try {
        const res = await NotificationService.getUnreadCount();
        const count = res?.count ?? (typeof res === 'number' ? res : 0);
        if (isMounted) {
          setUnreadCount(typeof count === 'number' ? count : Number(count) || 0);
        }
      } catch {
        if (isMounted) {
          setUnreadCount(0);
        }
      } finally {
        isFetchingRef.current = false;
      }
    };

    // Initial fetch on mount
    fetchCount();

    // Poll every 60 seconds
    const interval = setInterval(fetchCount, 60000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const handlePress = () => {
    // Route to the appropriate notifications screen per portal
    if (portalRole === 'patient') {
      router.push('/patient/notifications' as any);
    } else if (portalRole === 'doctor') {
      router.push('/doctor/notifications' as any);
    } else if (portalRole === 'admin') {
      router.push('/admin/notifications' as any);
    } else if (portalRole === 'receptionist') {
      router.push('/receptionist/notifications' as any);
    }
  };

  return (
    <TouchableOpacity onPress={handlePress} style={[styles.container, style]} activeOpacity={0.7}>
      <Ionicons name="notifications-outline" size={size} color={color} />
      {unreadCount > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 6,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#ef4444',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
});

export default NotificationBell;
