import { PageResponse } from "./AdminService";
import api from "./api";

export interface DoctorResponse {
  id: string;

  accountId?: string;
  accountName?: string;
  accountEmail?: string;
  /** True when the doctor's login account has been blocked by an admin. */
  accountBlocked?: boolean;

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
  profileCompleted?: boolean;
  onboardingStatus?:
    | "PROFILE_INCOMPLETE"
    | "PENDING_APPROVAL"
    | "APPROVED"
    | "REJECTED"
    | string;
  createdAt?: string;
  assignedDepartments?: {
    id: string;
    departmentName: string;
    hospitalId?: string;
    hospitalName?: string;
  }[];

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
  size = 10,
): Promise<PageResponse<DoctorResponse>> => {
  const response = await api.get<PageResponse<DoctorResponse>>(
    `/api/doctors?search=${encodeURIComponent(search)}&page=${page}&size=${size}`,
  );

  return response.data;
};

export const getDoctorByAccountId = async (
  accountId: string,
): Promise<DoctorResponse> => {
  const response = await api.get<DoctorResponse>(
    `/api/doctors/by-account/${accountId}`,
  );

  return response.data;
};

export const getDoctorById = async (id: string): Promise<DoctorResponse> => {
  const response = await api.get<DoctorResponse>(`/api/doctors/${id}`);

  return response.data;
};

export const createDoctorProfile = async (
  data: any,
): Promise<DoctorResponse> => {
  const response = await api.post<DoctorResponse>("/api/doctors", data);

  return response.data;
};

export const updateDoctorProfile = async (
  id: string,
  data: any,
): Promise<DoctorResponse> => {
  const response = await api.put<DoctorResponse>(`/api/doctors/${id}`, data);

  return response.data;
};

export const registerDoctor = createDoctorProfile;

export interface PatientDoctorSearchParams {
  search?: string;
  specialization?: string;
  hospitalId?: string;
  departmentId?: string;
  maxFee?: number;
  minExperience?: number;
  page?: number;
  size?: number;
}

export const searchDoctorsForPatient = async (
  params: PatientDoctorSearchParams = {},
): Promise<PageResponse<DoctorResponse>> => {
  const query = new URLSearchParams();

  if (params.search?.trim()) {
    query.append("search", params.search.trim());
  }

  if (params.specialization?.trim()) {
    query.append("specialization", params.specialization.trim());
  }

  if (params.hospitalId) {
    query.append("hospitalId", params.hospitalId);
  }

  if (params.departmentId) {
    query.append("departmentId", params.departmentId);
  }

  if (params.maxFee !== undefined) {
    query.append("maxFee", String(params.maxFee));
  }

  if (params.minExperience !== undefined) {
    query.append("minExperience", String(params.minExperience));
  }

  query.append("page", String(params.page ?? 0));

  query.append("size", String(params.size ?? 10));

  const response = await api.get<PageResponse<DoctorResponse>>(
    `/api/doctors/patient/search?${query.toString()}`,
  );

  return response.data;
};

export const getOnlineDoctors = async (): Promise<string[]> => {
  const response = await api.get<string[]>("/api/doctors/presence");
  return response.data;
};

export interface DoctorAffiliationResponse {
  id: string;
  doctorId: string;
  doctorName?: string;
  hospitalId: string;
  hospitalName?: string;
  hospitalCity?: string;
  departmentId?: string;
  departmentName?: string;
  consultationFee?: number;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED" | string;
  activeDuty: boolean;
}

export const getMyAffiliations = async (): Promise<
  DoctorAffiliationResponse[]
> => {
  const response = await api.get<DoctorAffiliationResponse[]>(
    "/api/doctors/my-affiliations",
  );
  return response.data;
};

export const switchActiveHospital = async (
  hospitalId: string,
  _doctorId?: string,
): Promise<{ message: string; activeHospitalId: string }> => {
  const response = await api.put<{ message: string; activeHospitalId: string }>(
    `/api/doctors/active-hospital/${hospitalId}`,
  );
  return response.data;
};

export type DoctorAffiliation = DoctorAffiliationResponse;

export const submitAffiliationRequest = async (data: any): Promise<any> => {
  const response = await api.post("/api/doctors/affiliation-requests", data);
  return response.data;
};

export const DoctorService = {
  getAllDoctors,
  getDoctorByAccountId,
  getDoctorById,
  createDoctorProfile,
  updateDoctorProfile,
  getMyAffiliations: (_doctorId?: string) => getMyAffiliations(),
  switchActiveHospital,
  submitAffiliationRequest,
};
