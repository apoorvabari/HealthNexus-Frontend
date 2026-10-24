import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import VerifyClinicScreen from "../../src/components/admin/VerifyClinicScreen";
import { getHospitalById, HospitalResponse } from "../../src/services/HospitalService";
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";

export default function VerifyClinicRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; hospital?: string }>();
  const initialHospital = useMemo<HospitalResponse | null>(() => {
    if (!params.hospital) return null;
    try { return JSON.parse(params.hospital) as HospitalResponse; }
    catch (err) { console.error("Failed to parse hospital param", err); return null; }
  }, [params.hospital]);

  const [hospitalData, setHospitalData] = useState<HospitalResponse | null>(initialHospital);
  const [loading, setLoading] = useState<boolean>(Boolean(params.id && !initialHospital));

  useEffect(() => {
    if (initialHospital || !params.id) return;
    getHospitalById(params.id)
      .then((data) => setHospitalData(data))
      .catch((err) => console.error("Failed to fetch hospital by ID", err))
      .finally(() => setLoading(false));
  }, [initialHospital, params.id]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/admin/home");
    }
  };

  if (loading) {
    return (
      <LoadingIndicator
        message="Verifying Clinic Information..."
        color="#4F46E5"
        fullScreen
        variant="all"
      />
    );
  }

  return (
    <VerifyClinicScreen
      key={hospitalData?.id ?? "empty"}
      hospitalData={hospitalData}
      onBack={handleBack}
      onSaveSuccess={handleBack}
    />
  );
}

