import api from "./api";

export type ConsentType =
  | "APPOINTMENT_BOOKING"
  | "MEDICAL_RECORD_SHARING"
  | "PRESCRIPTION_ACCESS"
  | "MEDICAL_RECORDS"
  | "ALL";

export type ConsentStatus = "GRANTED" | "DECLINED" | "REVOKED";

export interface DoctorConsentRequest {
  doctorId: string | number;
  consentType?: ConsentType | string;
  accessLevel?: "ALL_RECORDS" | "APPOINTMENT_ONLY" | string;
  status: "GRANTED" | "REVOKED";
  scope?: string;
  version?: string;
}

export interface ConsentRequest {
  consentType: ConsentType;
  status: ConsentStatus;
  doctorId?: string;
  scope?: string;
  accessLevel?: string;
  version?: string;
}

export interface ConsentResponse {
  id: string;
  consentType: ConsentType;
  status: ConsentStatus;
  doctorId?: string;
  doctorName?: string;
  doctor?: {
    id?: string;
    user?: {
      id?: string;
      fullName?: string;
      firstName?: string;
      lastName?: string;
    };
  };
  scope?: string;
  accessLevel?: string;
  version?: string;
  consentedAt?: string;
  revokedAt?: string;
}

export const getMyConsents = async (): Promise<ConsentResponse[]> => {
  try {
    const response = await api.get<ConsentResponse[]>("/api/consents/my-consents");
    return Array.isArray(response.data) ? response.data : (response.data as any)?.content || [];
  } catch {
    const fallback = await api.get<ConsentResponse[]>("/api/consents");
    return Array.isArray(fallback.data) ? fallback.data : (fallback.data as any)?.content || [];
  }
};

export const grantConsent = async (payload: DoctorConsentRequest): Promise<any> => {
  return await api.post("/api/consents/grant", payload);
};

export const revokeConsent = async (
  typeOrDoctorId: ConsentType | string | number,
  doctorId?: string
): Promise<any> => {
  if (
    typeof typeOrDoctorId === "string" &&
    !doctorId &&
    !["APPOINTMENT_BOOKING", "MEDICAL_RECORD_SHARING", "PRESCRIPTION_ACCESS"].includes(typeOrDoctorId)
  ) {
    return await api.put(`/api/consents/revoke/${typeOrDoctorId}`);
  }
  if (typeof typeOrDoctorId === "number") {
    return await api.put(`/api/consents/revoke/${typeOrDoctorId}`);
  }
  const type = typeOrDoctorId as ConsentType;
  const url = doctorId
    ? `/api/consents/${type}/revoke?doctorId=${encodeURIComponent(doctorId)}`
    : `/api/consents/${type}/revoke`;
  return await api.patch(url);
};

export const getAvailableDoctors = async (): Promise<any> => {
  try {
    const res = await api.get("/api/doctors?page=0&size=50");
    const list = res.data?.content || res.data || [];
    return { data: Array.isArray(list) ? list : [] };
  } catch (err) {
    return { data: [] };
  }
};

export const getConsentByType = async (
  type: ConsentType
): Promise<ConsentResponse> => {
  const response = await api.get<ConsentResponse>(`/api/consents/${type}`);
  return response.data;
};

export const updateConsent = async (
  data: ConsentRequest | DoctorConsentRequest
): Promise<ConsentResponse> => {
  const response = await api.post<ConsentResponse>("/api/consents", data);
  return response.data;
};

export const toggleStandardConsent = async (
  consentType: ConsentType | string,
  action: "GRANT" | "REVOKE",
  scope = "ALL_RECORDS"
): Promise<ConsentResponse> => {
  const status = action === "GRANT" ? "GRANTED" : "REVOKED";
  try {
    const response = await api.post<ConsentResponse>("/api/consents/standard/toggle", {
      consentType,
      status,
      scope,
      version: "v1.0",
    });
    return response.data;
  } catch (err) {
    // Fallback to updateConsent endpoint
    const fallback = await api.post<ConsentResponse>("/api/consents", {
      consentType,
      status,
      scope,
      version: "v1.0",
    });
    return fallback.data;
  }
};

export const revokeDoctorConsent = async (doctorId: string | number): Promise<any> => {
  const res = await api.put(`/api/consents/revoke/${encodeURIComponent(doctorId)}`);
  return res.data;
};

export const grantDoctorConsent = async (payload: DoctorConsentRequest): Promise<any> => {
  return await grantConsent(payload);
};

export const ConsentService = {
  getMyConsents,
  grantConsent,
  grantDoctorConsent,
  revokeConsent: (doctorId: string | number) => revokeDoctorConsent(doctorId),
  revokeDoctorConsent,
  toggleStandardConsent,
  getAvailableDoctors,
  getConsentByType,
  updateConsent,
};

export default ConsentService;
