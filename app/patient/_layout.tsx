import { Stack } from "expo-router";
import RoleGuard from "../../src/components/auth/RoleGuard";

export default function PatientLayout() {
  return (
    <RoleGuard allowedRole="PATIENT">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleGuard>
  );
}
