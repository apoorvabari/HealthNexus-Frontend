import api from "./api";
import type { PageResponse } from "./AdminService";

export interface DepartmentResponse {
  id: string;
  departmentName: string;
  departmentCode?: string;
  hospitalId?: string;
  [key: string]: any;
}

export interface DepartmentDoctorResponse {
  id: string;
  accountId?: string;
  accountName?: string;
  hospitalId?: string;
  hospitalName?: string;
  departmentId?: string;
  departmentName?: string;
  specialization?: string;
  qualification?: string;
  experience?: number;
  consultationFee?: number;
  licenseNumber?: string;
  status?: string;
  verificationStatus?: string;
  licenseVerified?: boolean;
  degreeVerified?: boolean;
  specializationVerified?: boolean;
  verificationRemarks?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  message?: string;
}

export interface DepartmentAnalyticsResponse {
  totalDoctors: number;
  activeDoctors: number;
  inactiveDoctors: number;
  suspendedDoctors: number;
}

export const getAllDepartments = async (
  search = "",
  page = 0,
  size = 10,
  hospitalId?: string
): Promise<PageResponse<DepartmentResponse>> => {
  const params = new URLSearchParams({
    search,
    page: String(page),
    size: String(size),
  });

  if (hospitalId) {
    params.set("hospitalId", hospitalId);
  }

  const response = await api.get<PageResponse<DepartmentResponse>>(
    `/api/departments?${params.toString()}`
  );
  return response.data;
};

export const getDepartmentById = async (id: string): Promise<DepartmentResponse> => {
  const response = await api.get<DepartmentResponse>(`/api/departments/${id}`);
  return response.data;
};

export const getDepartmentsByHospital = async (
  hospitalId: string | number,
  search = "",
  page = 0,
  size = 100
): Promise<DepartmentResponse[]> => {
  try {
    const res = await api.get<any>(`/api/departments/hospital/${hospitalId}`);
    return Array.isArray(res.data) ? res.data : (res.data?.content || []);
  } catch {
    const response = await api.get<PageResponse<DepartmentResponse>>(
      `/api/departments?hospitalId=${encodeURIComponent(hospitalId)}&search=${encodeURIComponent(search)}&page=${page}&size=${size}`
    );
    return response.data.content || [];
  }
};

export const getPublicDepartmentsByHospital = async (
  hospitalId: string,
  search = "",
  page = 0,
  size = 100,
): Promise<DepartmentResponse[]> => {
  if (!hospitalId?.trim()) return [];

  const response = await api.get<PageResponse<DepartmentResponse>>(
    `/api/departments/public?hospitalId=${encodeURIComponent(hospitalId)}&search=${encodeURIComponent(search)}&page=${page}&size=${size}`,
  );

  return response.data.content || [];
};

export const createDepartment = async (data: any): Promise<DepartmentResponse> => {
  const headers = data?.hospitalId ? { "X-Hospital-Id": data.hospitalId } : undefined;
  const response = await api.post<DepartmentResponse>("/api/departments", data, { headers });
  return response.data;
};

export const updateDepartment = async (id: string, data: any): Promise<DepartmentResponse> => {
  const headers = data?.hospitalId ? { "X-Hospital-Id": data.hospitalId } : undefined;
  const response = await api.put<DepartmentResponse>(`/api/departments/${id}`, data, { headers });
  return response.data;
};

export const deleteDepartment = async (id: string): Promise<string> => {
  const response = await api.delete<string>(`/api/departments/${id}`);
  return response.data;
};

export const getDoctorsByDepartment = async (
  departmentId: string,
  page = 0,
  size = 10
): Promise<PageResponse<DepartmentDoctorResponse>> => {
  const response = await api.get<PageResponse<DepartmentDoctorResponse>>(
    `/api/departments/${departmentId}/doctors?page=${page}&size=${size}`
  );

  return response.data;
};

export const getDepartmentAnalytics = async (
  departmentId: string
): Promise<DepartmentAnalyticsResponse> => {
  const response = await api.get<DepartmentAnalyticsResponse>(
    `/api/departments/${departmentId}/analytics`
  );

  return response.data;
};

export const DepartmentService = {
  getDepartmentsByHospital: async (hospitalId: string | number) => {
    return await api.get(`/api/departments/hospital/${hospitalId}`);
  },
  getAllDepartments: async () => {
    return await api.get("/api/departments");
  },
};