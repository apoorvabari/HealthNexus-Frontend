import type { PageResponse } from "./AdminService";
export type { PageResponse };
import api from "./api";

export interface DoctorResponse {
  id: string;

  accountId?: string;
  accountName?: string;

  specialization?: string;
  licenseNumber?: string;
  qualification?: string;
  experience?: number;
  consultationFee?: number;

  status?: "ACTIVE" | "INACTIVE" | "SUSPENDED";

  verificationStatus?: "PENDING" | "APPROVED" | "REJECTED";
  licenseVerified?: boolean;
  degreeVerified?: boolean;
  specializationVerified?: boolean;
  verificationRemarks?: string;
  verifiedBy?: string;
  verifiedAt?: string;

  hospitalId?: string;
  hospitalName?: string;

  departmentId?: string;
  departmentName?: string;

  [key: string]: any;
}

export interface DoctorStatusUpdateRequest {
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
}

export interface DoctorVerificationRequest {
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
  licenseVerified: boolean;
  degreeVerified: boolean;
  specializationVerified: boolean;
  verificationRemarks?: string;
}

export const getAllDoctors = async (
  search = "",
  page = 0,
  size = 10
): Promise<PageResponse<DoctorResponse>> => {
  const cappedSize = Math.min(Math.max(1, size), 50);
  const response = await api.get<PageResponse<DoctorResponse>>(
    `/api/doctors?search=${encodeURIComponent(search)}&page=${page}&size=${cappedSize}`
  );

  return response.data;
};

export const getDoctorByAccountId = async (
  accountId: string
): Promise<DoctorResponse> => {
  const response = await api.get<DoctorResponse>(
    `/api/doctors/by-account/${accountId}`
  );

  return response.data;
};

export const getDoctorById = async (
  id: string
): Promise<DoctorResponse> => {
  const response = await api.get<DoctorResponse>(
    `/api/doctors/${id}`
  );

  return response.data;
};

export const createDoctorProfile = async (
  data: any
): Promise<DoctorResponse> => {
  const headers: Record<string, string> = {};
  if (data?.hospitalId) {
    headers["X-Hospital-Id"] = data.hospitalId;
  }
  const response = await api.post<DoctorResponse>(
    "/api/doctors",
    data,
    { headers }
  );

  return response.data;
};

export const updateDoctorProfile = async (
  id: string,
  data: any
): Promise<DoctorResponse> => {
  const headers: Record<string, string> = {};
  if (data?.hospitalId) {
    headers["X-Hospital-Id"] = data.hospitalId;
  }
  const response = await api.put<DoctorResponse>(
    `/api/doctors/${id}`,
    data,
    { headers }
  );

  return response.data;
};

export const registerDoctor = createDoctorProfile;

export interface DoctorSearchFilters {
  search?: string;
  specialization?: string;
  hospitalId?: string;
  departmentId?: string;
  maxFee?: number;
  minExperience?: number;
  page?: number;
  size?: number;
}

export interface NearbyDoctorFilters {
  latitude: number;
  longitude: number;
  radiusKm?: number;
  specialization?: string;
  maxFee?: number;
  minExperience?: number;
  page?: number;
  size?: number;
}

export const searchDoctorsForPatient = async (filters: DoctorSearchFilters = {}): Promise<PageResponse<DoctorResponse>> => {
  const params = new URLSearchParams();
  if (filters.search) params.append('search', filters.search);
  if (filters.specialization) params.append('specialization', filters.specialization);
  if (filters.hospitalId) params.append('hospitalId', filters.hospitalId);
  if (filters.departmentId) params.append('departmentId', filters.departmentId);
  if (filters.maxFee !== undefined) params.append('maxFee', String(filters.maxFee));
  if (filters.minExperience !== undefined) params.append('minExperience', String(filters.minExperience));
  params.append('page', String(filters.page ?? 0));
  params.append('size', String(filters.size ?? 10));
  const response = await api.get<PageResponse<DoctorResponse>>(`/api/doctors/patient/search?${params.toString()}`);
  return response.data;
};

export const getNearbyDoctors = async (filters: NearbyDoctorFilters): Promise<PageResponse<DoctorResponse>> => {
  const params = new URLSearchParams({
    latitude: String(filters.latitude), longitude: String(filters.longitude),
    radiusKm: String(filters.radiusKm ?? 10), page: String(filters.page ?? 0), size: String(filters.size ?? 10),
  });
  if (filters.specialization) params.append('specialization', filters.specialization);
  if (filters.maxFee !== undefined) params.append('maxFee', String(filters.maxFee));
  if (filters.minExperience !== undefined) params.append('minExperience', String(filters.minExperience));
  const response = await api.get<PageResponse<DoctorResponse>>(`/api/doctors/nearby?${params.toString()}`);
  return response.data;
};

export const getOnlineDoctors = async (): Promise<string[]> => {
  const response = await api.get<string[]>('/api/doctors/presence');
  return response.data;
};

export const updateMyPresenceStatus = async (isOnline: boolean): Promise<void> => {
  await api.patch(`/api/doctors/presence/status?isOnline=${isOnline}`);
};

export const getDoctorsByDepartment = async (departmentId: string | number): Promise<DoctorResponse[]> => {
  const response = await api.get<any>(`/api/doctors/department/${departmentId}`);
  return Array.isArray(response.data) ? response.data : (response.data?.content || []);
};

export const getDoctorsByHospital = async (hospitalId: string | number): Promise<DoctorResponse[]> => {
  const response = await api.get<any>(`/api/doctors/hospital/${hospitalId}`);
  return Array.isArray(response.data) ? response.data : (response.data?.content || []);
};

export const DoctorService = {
  getDoctorsByDepartment: async (departmentId: string | number) => {
    return await api.get(`/api/doctors/department/${departmentId}`);
  },

  getDoctorsByHospital: async (hospitalId: string | number) => {
    return await api.get(`/api/doctors/hospital/${hospitalId}`);
  },

  getAllDoctors: async () => {
    return await api.get('/api/doctors');
  },

  getMyAffiliations: async (doctorId?: string) => {
    const url = doctorId ? `/api/doctors/my-affiliations?doctorId=${encodeURIComponent(doctorId)}` : `/api/doctors/my-affiliations`;
    const res = await api.get<DoctorAffiliation[]>(url);
    return res.data;
  },

  switchActiveHospital: async (hospitalId: string, doctorId?: string) => {
    const url = doctorId
      ? `/api/doctors/active-hospital/${hospitalId}?doctorId=${encodeURIComponent(doctorId)}`
      : `/api/doctors/active-hospital/${hospitalId}`;
    const res = await api.put(url);
    return res.data;
  },

  getDoctorAffiliations: async (doctorId: string) => {
    const res = await api.get<DoctorAffiliation[]>(`/api/doctors/${doctorId}/affiliations`);
    return res.data;
  },

  addOrUpdateAffiliation: async (doctorId: string, data: Partial<DoctorAffiliation>) => {
    const res = await api.post<DoctorAffiliation>(`/api/doctors/${doctorId}/affiliations`, data);
    return res.data;
  },

  removeAffiliation: async (affiliationId: string) => {
    const res = await api.delete(`/api/doctors/affiliations/${affiliationId}`);
    return res.data;
  },

  submitAffiliationRequest: async (data: {
    hospitalId: string;
    departmentId: string;
    reason?: string;
  }) => {
    const res = await api.post<DoctorAffiliationRequestResponse>(
      "/api/doctors/affiliation-requests",
      data
    );
    return res.data;
  },

  getMyAffiliationRequests: async () => {
    const res = await api.get<DoctorAffiliationRequestResponse[]>(
      "/api/doctors/my-affiliation-requests"
    );
    return res.data;
  },

  getPendingAffiliationRequestsForAdmin: async (
    hospitalId?: string,
    status?: "PENDING" | "APPROVED" | "REJECTED"
  ) => {
    const params = new URLSearchParams();
    if (hospitalId) params.append("hospitalId", hospitalId);
    if (status) params.append("status", status);
    const queryString = params.toString() ? `?${params.toString()}` : "";
    const res = await api.get<DoctorAffiliationRequestResponse[]>(
      `/api/doctors/admin/affiliation-requests${queryString}`
    );
    return res.data;
  },

  reviewAffiliationRequest: async (
    requestId: string,
    review: { approved: boolean; adminNotes?: string }
  ) => {
    const res = await api.put<DoctorAffiliationRequestResponse>(
      `/api/doctors/admin/affiliation-requests/${requestId}`,
      review
    );
    return res.data;
  },
};

export interface DoctorAffiliation {
  id: string;
  doctorId: string;
  doctorName?: string;
  hospitalId: string;
  hospitalName?: string;
  hospitalAddress?: string;
  hospitalCity?: string;
  departmentId: string;
  departmentName?: string;
  consultationFee?: number;
  activeDuty: boolean;
  status: "ACTIVE" | "INACTIVE" | "ON_LEAVE";
  createdAt?: string;
}

export interface DoctorAffiliationRequestResponse {
  id: string;
  doctorId: string;
  doctorName?: string;
  doctorSpecialization?: string;
  hospitalId: string;
  hospitalName?: string;
  departmentId: string;
  departmentName?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reason?: string;
  adminNotes?: string;
  createdAt: string;
  reviewedAt?: string;
}

