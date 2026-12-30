import api from "./api";

export interface ConsultationResponse {
  id: string;
  appointmentId: string;
  doctorId: string;
  doctorName?: string;
  patientId: string;
  patientName?: string;
  status: string;
  startTime?: string;
  endTime?: string;
  remarks?: string;
  visitSaved?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const saveVisit = async (
  consultationId: string,
  remarks: string,
): Promise<ConsultationResponse> => {
  const response = await api.put<ConsultationResponse>(
    `/api/consultations/${consultationId}/visit`,
    { remarks },
  );
  return response.data;
};

export const getConsultationByAppointmentId = async (
  appointmentId: string,
): Promise<ConsultationResponse> => {
  const response = await api.get<ConsultationResponse>(
    `/api/consultations/appointment/${appointmentId}`,
  );
  return response.data;
};

export const startConsultationTimer = async (
  appointmentId: string,
): Promise<any> => {
  const response = await api.post(`/api/consultations/${appointmentId}/start`);
  return response.data;
};

export const endConsultationTimer = async (
  appointmentId: string,
): Promise<{
  durationMinutes: number;
  result: "EARLY" | "ON_TIME" | "OVERRUN";
  deltaMinutes: number;
  suggestCallNext: boolean;
  waitingCount: number;
  shiftedEstimates: Array<{
    appointmentId: string;
    estimatedStartTime: string;
    pastClosingTime: boolean;
  }>;
}> => {
  const response = await api.post(`/api/consultations/${appointmentId}/end`);
  return response.data;
};

export const updateDoctorDutyStatus = async (
  status: "ONLINE" | "OFFLINE",
): Promise<any> => {
  const response = await api.patch("/api/doctors/duty-status", null, {
    params: { status },
  });
  return response.data;
};
