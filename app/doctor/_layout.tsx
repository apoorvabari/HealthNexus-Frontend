import { Stack } from "expo-router";
import RoleGuard from "../../src/components/auth/RoleGuard";

export default function DoctorLayout() {
  return (
    <RoleGuard allowedRole="DOCTOR">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleGuard>
  );
}
