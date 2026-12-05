import api from "./api";

export interface PatientResponse {
  id: string;
  accountId?: string;
  accountName?: string;
  patientCode?: string;
  dateOfBirth?: string;
  gender?: string;
  bloodGroup?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  relationship?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  status?: string;
  profilePicture?: string;
  hospitalId?: string;
  hospitalName?: string;
  [key: string]: any;
}

export const getAllPatients = async (): Promise<PatientResponse[]> => {
  const response = await api.get<PatientResponse[]>("/api/patients");
  return response.data;
};

export const getMyPatientProfile = async (): Promise<PatientResponse> => {
  const response = await api.get<PatientResponse>("/api/patients/me");
  return response.data;
};

export const getPatientByAccountId = async (
  accountId: string,
): Promise<PatientResponse> => {
  const response = await api.get<PatientResponse>(
    `/api/patients/by-account/${accountId}`,
  );
  return response.data;
};

export const getPatientById = async (id: string): Promise<PatientResponse> => {
  const response = await api.get<PatientResponse>(`/api/patients/${id}`);
  return response.data;
};

export const createPatientProfile = async (
  data: any,
): Promise<PatientResponse> => {
  const response = await api.post<PatientResponse>("/api/patients", data);
  return response.data;
};

export const updatePatientProfile = async (
  id: string,
  data: any,
): Promise<PatientResponse> => {
  const response = await api.put<PatientResponse>(`/api/patients/${id}`, data);
  return response.data;
};

export const deletePatient = async (id: string): Promise<string> => {
  const response = await api.delete(`/api/patients/${id}`);
  return response.data;
};

export const getPatientMedicalHistoryPdf = async (
  patientId: string,
): Promise<ArrayBuffer> => {
  const response = await api.get(
    `/api/patients/${patientId}/medical-history/pdf`,
    {
      responseType: "arraybuffer",
    },
  );
  return response.data;
};

export const registerPatient = createPatientProfile;
