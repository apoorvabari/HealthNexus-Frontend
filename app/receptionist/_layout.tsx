import { Stack } from "expo-router";
import RoleGuard from "../../src/components/auth/RoleGuard";

export default function ReceptionistLayout() {
  return (
    <RoleGuard allowedRole="RECEPTIONIST">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleGuard>
  );
}
