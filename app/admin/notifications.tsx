import React from 'react';
import { NotificationListScreen } from '../../src/components/ui/NotificationListScreen';

export default function AdminNotifications() {
  return <NotificationListScreen title="Admin Notifications" fallbackRoute="/admin/home" />;
}
