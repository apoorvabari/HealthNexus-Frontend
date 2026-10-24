import api from "./api";
import { getSelectedHospitalId, setSelectedHospitalId } from "../storage/AuthStorage";

export interface ReceptionistResponse {
  id: string;
  accountId?: string;
  accountName?: string;
  employeeCode?: string;
  shift?: string;
  joiningDate?: string;
  status?: string;
  hospitalId?: string;
  hospitalName?: string;
  departmentId?: string;
  departmentName?: string;
  [key: string]: any;
}

export const getAllReceptionists = async (): Promise<ReceptionistResponse[]> => {
  const response = await api.get<ReceptionistResponse[]>("/api/receptionists");
  return response.data;
};

/**
 * Loads the authenticated receptionist profile.
 *
 * The backend GET /api/receptionists endpoint is already tenant-scoped:
 * - RECEPTIONIST -> only their own profile
 * - ADMIN/DOCTOR -> profiles from their authorized hospital
 *
 * Using this endpoint avoids depending on /by-account/{accountId},
 * which may not exist in an older running backend build.
 */
export const getReceptionistByAccountId = async (
  accountId: string,
): Promise<ReceptionistResponse> => {
  if (!accountId?.trim()) {
    throw new Error("Account ID is required");
  }

  const response = await api.get<ReceptionistResponse>(
    `/api/receptionists/by-account/${accountId}`,
  );

  return response.data;
};

export const getReceptionistById = async (
  id: string
): Promise<ReceptionistResponse> => {
  const response = await api.get<ReceptionistResponse>(
    `/api/receptionists/${id}`
  );

  return response.data;
};

export const createReceptionistProfile = async (
  data: any
): Promise<ReceptionistResponse> => {
  const headers: Record<string, string> = {};
  if (data?.hospitalId) {
    headers["X-Hospital-Id"] = data.hospitalId;
  }

  const response = await api.post<ReceptionistResponse>(
    "/api/receptionists",
    data,
    { headers }
  );

  return response.data;
};

export const updateReceptionistProfile = async (
  id: string,
  data: any
): Promise<ReceptionistResponse> => {
  const response = await api.put<ReceptionistResponse>(
    `/api/receptionists/${id}`,
    data
  );

  return response.data;
};

export const registerReceptionist = createReceptionistProfile;

export const registerWalkInPatient = async (
  data: any
): Promise<any> => {
  let selectedHospitalId = await getSelectedHospitalId();
  if (!selectedHospitalId) {
    try {
      const me = await getCurrentReceptionistProfile();
      if (me?.hospitalId) {
        selectedHospitalId = me.hospitalId;
        await setSelectedHospitalId(me.hospitalId);
      }
    } catch (e) {
      // ignore
    }
  }

  const headers: Record<string, string> = {};
  if (selectedHospitalId) {
    headers["X-Hospital-Id"] = selectedHospitalId;
  }

  const response = await api.post(
    "/api/receptionists/register-walkin",
    data,
    { headers }
  );

  return response.data;
};

export const getCurrentReceptionistProfile = async (): Promise<ReceptionistResponse> => {
  const response = await api.get<ReceptionistResponse>("/api/receptionists/me");
  return response.data;
};

export const updateCurrentReceptionistProfile = async (
  data: any
): Promise<ReceptionistResponse> => {
  const response = await api.put<ReceptionistResponse>("/api/receptionists/me", data);
  return response.data;
};

export const uploadProfileImage = async (formData: FormData): Promise<any> => {
  const response = await api.post("/api/receptionists/profile-image", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return response.data;
};

export const callPatient = async (
  patientId: string,
  message?: string
): Promise<string> => {
  const params: Record<string, string> = {
    patientId,
  };

  if (message?.trim()) {
    params.message = message.trim();
  }

  const response = await api.post<string>(
    "/api/receptionists/call-patient",
    null,
    { params }
  );

  return response.data;
};

export const ReceptionistService = {
  getCurrentReceptionistProfile,
  updateReceptionistProfile,
  updateCurrentReceptionistProfile,
  uploadProfileImage,
  getAllReceptionists,
  getReceptionistById,
  getReceptionistByAccountId,
  createReceptionistProfile,
  registerReceptionist,
  registerWalkInPatient,
  callPatient,
};

export default ReceptionistService;