import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { NotificationService } from '../../services/NotificationService';
import LoadingIndicator from './LoadingIndicator';

export const NotificationListScreen = ({
  title = 'Notifications',
  fallbackRoute,
}: {
  title?: string;
  fallbackRoute?: string;
}) => {
  const router = useRouter();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const res = await NotificationService.getMyNotifications();
      // Handle response structure: PageResponse has .content or raw array
      const rawData = res?.content ?? (Array.isArray(res) ? res : []);
      const list = Array.isArray(rawData) ? rawData : [];
      const seen = new Set<string>();
      const uniqueList: any[] = [];
      for (const item of list) {
        const idKey = String(item?.id ?? "");
        if (idKey && !seen.has(idKey)) {
          seen.add(idKey);
          uniqueList.push(item);
        } else if (!idKey) {
          uniqueList.push(item);
        }
      }
      setNotifications(uniqueList);
    } catch {
      Alert.alert('Notice', 'Unable to fetch notifications at this time.');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (id: string | number) => {
    try {
      await NotificationService.markAsRead(id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, read: true, isRead: true } : item))
      );
    } catch {
      // Ignored
    }
  };

  const renderItem = ({ item }: { item: any }) => {
    const isRead = item.read || item.isRead;
    return (
      <TouchableOpacity
        style={[styles.card, !isRead && styles.unreadCard]}
        onPress={() => handleMarkAsRead(item.id)}
        activeOpacity={0.8}
      >
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, !isRead && styles.unreadTitle]}>{item.title}</Text>
          <Text style={styles.timeText}>
            {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ''}
          </Text>
        </View>
        <Text style={styles.cardMessage}>{item.message}</Text>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <LoadingIndicator
        message="Loading Notifications..."
        color="#0284C7"
        fullScreen={true}
        variant="all"
      />
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else if (fallbackRoute) {
              router.replace(fallbackRoute as any);
            }
          }}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{title}</Text>
        <View style={{ width: 24 }} />
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(item, index) => (item?.id ? `notif-${item.id}` : `notif-${index}`)}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No notifications yet.</Text>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  unreadCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#0284c7',
    backgroundColor: '#f0f9ff',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#334155' },
  unreadTitle: { color: '#0284c7', fontWeight: '700' },
  timeText: { fontSize: 12, color: '#94a3b8' },
  cardMessage: { fontSize: 13, color: '#64748b', lineHeight: 18 },
  emptyText: { textAlign: 'center', color: '#94a3b8', marginTop: 40, fontSize: 14 },
});

export default NotificationListScreen;
