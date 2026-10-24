import { Stack } from "expo-router";
import RoleGuard from "../../src/components/auth/RoleGuard";

export default function AdminLayout() {
  return (
    <RoleGuard allowedRole="ADMIN">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleGuard>
  );
}
