import React, { useEffect, useState } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useRouter, useSegments } from "expo-router";
import Toast from "react-native-toast-message";
import { getAuthToken, getUserSession } from "../../storage/AuthStorage";

import LoadingIndicator from "../ui/LoadingIndicator";

interface RoleGuardProps {
  allowedRole: "ADMIN" | "DOCTOR" | "RECEPTIONIST" | "PATIENT";
  children: React.ReactNode;
}

export default function RoleGuard({ allowedRole, children }: RoleGuardProps) {
  const router = useRouter();
  const segments = useSegments();
  const [authorized, setAuthorized] = useState<boolean | null>(null);

  // Check if current route is an unauthenticated public auth screen (e.g. login or register)
  const currentSegment = segments[segments.length - 1] || "";
  const isPublicAuthRoute =
    currentSegment === "login" ||
    currentSegment === "register" ||
    currentSegment === "verify-clinic";

  useEffect(() => {
    let isMounted = true;

    if (isPublicAuthRoute) {
      setAuthorized(true);
      return;
    }

    const checkAccess = async () => {
      try {
        const token = await getAuthToken();
        const session = await getUserSession();

        if (!token || !session) {
          if (isMounted) {
            setAuthorized(false);
            Toast.show({
              type: "error",
              text1: "Access Denied",
              text2: "Please sign in to access this workspace.",
            });
            router.replace("/select-portal");
          }
          return;
        }

        const userRole = (session.role || "").toUpperCase().replace("ROLE_", "");

        if (userRole !== allowedRole) {
          if (isMounted) {
            setAuthorized(false);
            Toast.show({
              type: "error",
              text1: "Unauthorized Portal Access",
              text2: `You do not have ${allowedRole.toLowerCase()} permissions.`,
            });
            // Safely redirect to user's assigned workspace or portal selector
            const target =
              userRole === "PATIENT"
                ? "/patient/home"
                : userRole === "DOCTOR"
                ? "/doctor/home"
                : userRole === "RECEPTIONIST"
                ? "/receptionist/home"
                : userRole === "ADMIN"
                ? "/admin/home"
                : "/select-portal";
            router.replace(target as any);
          }
          return;
        }

        if (isMounted) {
          setAuthorized(true);
        }
      } catch (err) {
        if (isMounted) {
          setAuthorized(false);
          router.replace("/select-portal");
        }
      }
    };

    void checkAccess();

    return () => {
      isMounted = false;
    };
  }, [allowedRole, isPublicAuthRoute, segments]);

  if (isPublicAuthRoute) {
    return <>{children}</>;
  }

  if (authorized === null) {
    const portalColor =
      allowedRole === "DOCTOR"
        ? "#0D9488"
        : allowedRole === "RECEPTIONIST"
        ? "#D97706"
        : allowedRole === "ADMIN"
        ? "#4F46E5"
        : "#0284C7";

    return (
      <LoadingIndicator
        message={`Verifying ${allowedRole.toLowerCase()} workspace...`}
        color={portalColor}
        fullScreen={true}
        variant="all"
      />
    );
  }

  if (!authorized) {
    return null;
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
});
