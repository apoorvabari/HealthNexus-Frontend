import React from 'react';
import { NotificationListScreen } from '../../src/components/ui/NotificationListScreen';

export default function DoctorNotifications() {
  return <NotificationListScreen title="Doctor Notifications" fallbackRoute="/doctor/home" />;
}
