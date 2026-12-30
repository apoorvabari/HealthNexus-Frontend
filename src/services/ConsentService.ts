import api from "./api";

export type ConsentType =
  "APPOINTMENT_BOOKING" | "MEDICAL_RECORD_SHARING" | "PRESCRIPTION_ACCESS";
export type ConsentStatus = "GRANTED" | "DECLINED" | "REVOKED";

export interface ConsentRequest {
  consentType: ConsentType;
  status: ConsentStatus;
  doctorId?: string;
}

export interface DoctorConsentRequest {
  doctorId: string | number;
  consentType: ConsentType | string;
  accessLevel?: string;
  version?: string;
  status: ConsentStatus;
}

export interface ConsentResponse {
  id: string;
  consentType: ConsentType | string;
  status: ConsentStatus;
  consentedAt?: string;
  revokedAt?: string;
  doctorId?: string;
  doctorName?: string;
  doctor?: any;
  accessLevel?: string;
  scope?: string;
  [key: string]: any;
}

export const getMyConsents = async (): Promise<ConsentResponse[]> => {
  const response = await api.get<ConsentResponse[]>("/api/consents");
  return response.data;
};

export const getConsentByType = async (
  type: ConsentType,
): Promise<ConsentResponse> => {
  const response = await api.get<ConsentResponse>(`/api/consents/${type}`);
  return response.data;
};

export const updateConsent = async (
  data: ConsentRequest,
): Promise<ConsentResponse> => {
  const response = await api.post<ConsentResponse>("/api/consents", data);
  return response.data;
};

export const revokeConsent = async (
  type: ConsentType,
): Promise<ConsentResponse> => {
  const response = await api.patch<ConsentResponse>(
    `/api/consents/${type}/revoke`,
  );
  return response.data;
};

export const getAvailableDoctors = async (): Promise<any[]> => {
  const response = await api.get<any>("/api/doctors", {
    params: { page: 0, size: 50 },
  });
  return response.data?.content ?? response.data ?? [];
};

export const grantConsent = async (
  data: DoctorConsentRequest,
): Promise<ConsentResponse> => {
  const response = await api.post<ConsentResponse>("/api/consents/grant", data);
  return response.data;
};

export const revokeDoctorConsent = async (
  doctorId: string | number,
  consentType: ConsentType | string = "MEDICAL_RECORD_SHARING",
): Promise<ConsentResponse> => {
  const response = await api.delete<ConsentResponse>(
    `/api/consents/${consentType}/revoke`,
    { params: { doctorId } },
  );
  return response.data;
};

export const ConsentService = {
  getMyConsents,
  getConsentByType,
  updateConsent,
  revokeConsent,
  getAvailableDoctors,
  grantConsent,
  grantDoctorConsent: grantConsent,
  toggleStandardConsent: async (
    typeOrData: ConsentType | ConsentRequest | string,
    statusOrAction?: ConsentStatus | string,
  ): Promise<ConsentResponse> => {
    let payload: any;
    if (typeof typeOrData === "string") {
      const upperType = typeOrData.trim().toUpperCase();
      const consentType =
        upperType === "MEDICAL_RECORDS" || upperType === "ALL"
          ? "MEDICAL_RECORD_SHARING"
          : upperType;
      const upperStatus = (statusOrAction || "GRANTED").trim().toUpperCase();
      const status =
        upperStatus === "GRANT" || upperStatus === "ENABLE"
          ? "GRANTED"
          : upperStatus === "REVOKE" || upperStatus === "DISABLE"
            ? "REVOKED"
            : upperStatus;
      payload = { consentType, status };
    } else {
      payload = typeOrData;
    }
    const response = await api.post<ConsentResponse>(
      "/api/consents/standard/toggle",
      payload,
    );
    return response.data;
  },
  revokeDoctorConsent,
};
