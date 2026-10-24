import api from "./api";
import type { PageResponse } from "./AdminService";

export interface HospitalResponse {
  id: string;

  hospitalName: string;
  hospitalCode?: string;

  email?: string;
  phoneNumber?: string;

  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;

  hospitalType?: "GOVERNMENT" | "PRIVATE" | "TRUST" | "CLINIC";
  registrationNumber?: string;

  // Operational status
  status?: "ACTIVE" | "INACTIVE" | "SUSPENDED";

  // Admin verification
  verificationStatus?: "PENDING" | "APPROVED" | "REJECTED";

  detailsVerified?: boolean;
  locationVerified?: boolean;

  verificationRemarks?: string;
  verifiedBy?: string;
  verifiedAt?: string;

  [key: string]: any;
}

export interface PublicHospitalResponse {
  id: string;
  hospitalName: string;
  hospitalCode?: string;
  city?: string;
  state?: string;
  hospitalType?: string;
  [key: string]: any;
}

export const getAllHospitals = async (
  search = "",
  page = 0,
  size = 10,
): Promise<PageResponse<HospitalResponse>> => {
  const response = await api.get<PageResponse<HospitalResponse>>(
    `/api/hospitals?search=${encodeURIComponent(search)}&page=${page}&size=${size}`,
  );

  return response.data;
};

export const getPublicHospitals = async (): Promise<PublicHospitalResponse[]> => {
  const response = await api.get<PublicHospitalResponse[]>(
    "/api/hospitals/public"
  );

  return response.data;
};

export const getHospitalById = async (id: string): Promise<HospitalResponse> => {
  const response = await api.get<HospitalResponse>(`/api/hospitals/${id}`);
  return response.data;
};

export const createHospital = async (data: any): Promise<HospitalResponse> => {
  const response = await api.post<HospitalResponse>("/api/hospitals", data);
  return response.data;
};

export const updateHospital = async (id: string, data: any): Promise<HospitalResponse> => {
  const response = await api.put<HospitalResponse>(`/api/hospitals/${id}`, data);
  return response.data;
};

export const deleteHospital = async (id: string): Promise<string> => {
  const response = await api.delete<string>(`/api/hospitals/${id}`);
  return response.data;
};

export const verifyHospital = async (
  id: string,
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED",
  verificationRemarks?: string,
  detailsVerified = false,
  locationVerified = false
): Promise<HospitalResponse> => {
  const response = await api.put<HospitalResponse>(
    `/api/admin/hospitals/${id}/verification`,
    {
      verificationStatus,
      detailsVerified,
      locationVerified,
      verificationRemarks,
    }
  );
  return response.data;
};

export const HospitalService = {
  getAllHospitals: async (search = "", page = 0, size = 100) => {
    return await api.get(`/api/hospitals?search=${encodeURIComponent(search)}&page=${page}&size=${size}`);
  },
  getPublicHospitals: async () => {
    return await api.get("/api/hospitals/public");
  },
  getHospitalById: async (id: string | number) => {
    return await api.get(`/api/hospitals/${id}`);
  },
};

