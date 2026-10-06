import api from "./api";

export interface MedicalReportResponse {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  reportName: string;
  reportType: string;
  fileData?: string;
  createdAt: string;
}

export const getPatientMedicalReports = async (
  patientId: string,
): Promise<MedicalReportResponse[]> => {
  const response = await api.get(`/api/medical-reports/patient/${patientId}`);
  return response.data;
};

export const getMedicalReportById = async (
  reportId: string,
): Promise<MedicalReportResponse> => {
  const response = await api.get(`/api/medical-reports/${reportId}`);
  return response.data;
};

export interface MedicalReportRequest {
  patientId: string;
  doctorId?: string;
  reportName: string;
  reportType: string;
  fileData?: string;
}

export const createMedicalReport = async (
  report: MedicalReportRequest,
): Promise<MedicalReportResponse> => {
  const response = await api.post<MedicalReportResponse>("/api/medical-reports", report);
  return response.data;
};

export const deleteMedicalReport = async (reportId: string): Promise<void> => {
  await api.delete(`/api/medical-reports/${reportId}`);
};
