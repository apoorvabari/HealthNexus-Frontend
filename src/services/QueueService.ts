import api from "./api";

export interface QueueResponse {
  id: string;
  tokenNumber?: number | string;
  queueNumber?: number;
  appointmentNumber?: string;
  queueStatus?: string;
  status?: string;
  patientName?: string;
  patientId?: string;
  doctorId?: string;
  doctorName?: string;
  hospitalId?: string;
  [key: string]: any;
}
export const checkIn = async (data: { appointmentId?: string; patientId?: string; doctorId?: string; hospitalId?: string }): Promise<QueueResponse> => {
  const response = await api.post<QueueResponse>("/api/queue/check-in", data);
  return response.data;
};

export const checkInPatient = checkIn;

export const getTodayQueue = async (): Promise<QueueResponse[]> => {
  const response = await api.get<QueueResponse[]>("/api/queue/today");
  return response.data;
};

export const getTodayQueueByDoctor = async (doctorId: string): Promise<QueueResponse[]> => {
  const response = await api.get<QueueResponse[]>(`/api/queue/doctor/${doctorId}`);
  return response.data;
};

export const getQueueByHospital = async (hospitalId: string): Promise<QueueResponse[]> => {
  try {
    const response = await api.get<QueueResponse[]>(`/api/queue/hospital/${hospitalId}`);
    return response.data;
  } catch {
    return await getTodayQueue();
  }
};

export const updateQueueStatus = async (queueId: string, status: string): Promise<QueueResponse> => {
  if (status === "IN_CONSULTATION") return await startConsultation(queueId);
  if (status === "COMPLETED") return await completeConsultation(queueId);
  if (status === "SKIPPED") return await skipQueuePatient(queueId);
  const response = await api.put<QueueResponse>(`/api/queue/${queueId}/status`, null, {
    params: { status },
  });
  return response.data;
};

export const callNextPatient = async (doctorId: string): Promise<QueueResponse> => {
  const response = await api.put<QueueResponse>(`/api/queue/call-next?doctorId=${doctorId}`);
  return response.data;
};

export const startConsultation = async (queueId: string): Promise<QueueResponse> => {
  const response = await api.put<QueueResponse>(`/api/queue/start/${queueId}`);
  return response.data;
};

export const completeConsultation = async (queueId: string): Promise<QueueResponse> => {
  const response = await api.put<QueueResponse>(`/api/queue/complete/${queueId}`);
  return response.data;
};

export const skipQueuePatient = async (queueId: string): Promise<QueueResponse> => {
  const response = await api.put<QueueResponse>(`/api/queue/skip/${queueId}`);
  return response.data;
};

export const recallQueue = async (queueId: string): Promise<QueueResponse> => {
  const response = await api.put<QueueResponse>(`/api/queue/recall/${queueId}`);
  return response.data;
};
