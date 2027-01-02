import api from "./api";

export interface AppointmentRequest {
  hospitalId?: string;
  departmentId?: string;
  doctorId?: string;
  patientId?: string;
  bookedByReceptionistId?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  appointmentType?: string;
  appointmentStatus?: string;
  status?: string;
  consultationMode?: string;
  remarks?: string;
  reasonForVisit?: string;
}

export interface AppointmentResponse {
  id: string;
  appointmentNumber?: string;
  hospitalId?: string;
  hospitalName?: string;
  departmentId?: string;
  departmentName?: string;
  doctorId?: string;
  doctorName?: string;
  patientId?: string;
  patientName?: string;
  bookedByReceptionistId?: string;
  bookedByReceptionistName?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  appointmentType?: string;
  appointmentStatus?: string;
  status?: string;
  consultationMode?: string;
  remarks?: string;
  reasonForVisit?: string;
  message?: string;
  createdAt?: string;
  doctorSpecialization?: string;
  consultationFee?: number;
  queueNumber?: number;
  tokenNumber?: string;
  queueStatus?: string;
}

export const createAppointment = async (
  data: AppointmentRequest,
): Promise<AppointmentResponse> => {
  if (!data.appointmentType) {
    throw new Error("Please select an appointment type.");
  }
  const payload = {
    ...data,
    remarks: data.remarks || data.reasonForVisit,
    appointmentType: data.appointmentType,
    consultationMode:
      data.consultationMode ||
      (data.appointmentType === "ONLINE" ? "VIDEO" : "OPD"),
  };
  const response = await api.post<AppointmentResponse>(
    "/api/appointments",
    payload,
  );
  return response.data;
};

export const getAppointmentById = async (
  id: string,
): Promise<AppointmentResponse> => {
  const response = await api.get<AppointmentResponse>(
    `/api/appointments/${id}`,
  );
  return response.data;
};

export const getAllAppointments = async (): Promise<AppointmentResponse[]> => {
  const response = await api.get<AppointmentResponse[]>("/api/appointments");
  return response.data;
};

export const updateAppointment = async (
  id: string,
  data: AppointmentRequest,
): Promise<AppointmentResponse> => {
  const response = await api.put<AppointmentResponse>(
    `/api/appointments/${id}`,
    data,
  );
  return response.data;
};

export const updateAppointmentAsPatient = async (
  id: string,
  data: Partial<AppointmentRequest>,
): Promise<AppointmentResponse> => {
  const response = await api.put<AppointmentResponse>(
    `/api/appointments/patient/${id}`,
    data,
  );
  return response.data;
};

export const deleteAppointment = async (id: string): Promise<string> => {
  const response = await api.delete<string>(`/api/appointments/${id}`);
  return response.data;
};

export const getTodayAppointments = async (): Promise<
  AppointmentResponse[]
> => {
  const response = await api.get<AppointmentResponse[]>(
    "/api/appointments/today",
  );
  return response.data;
};

export const getAppointmentsByDoctor = async (
  doctorId: string,
): Promise<AppointmentResponse[]> => {
  const response = await api.get<AppointmentResponse[]>(
    `/api/appointments/doctor/${doctorId}`,
  );
  return response.data;
};

export const getAppointmentsByPatient = async (
  patientId: string,
): Promise<AppointmentResponse[]> => {
  const response = await api.get<AppointmentResponse[]>(
    `/api/appointments/patient/${patientId}`,
  );
  return response.data;
};

export const getAvailableSlots = async (
  doctorId: string,
  date: string,
): Promise<string[]> => {
  const response = await api.get<string[]>(
    `/api/appointments/slots?doctorId=${doctorId}&date=${date}`,
  );
  return response.data;
};

export const holdSlot = async (
  doctorId: string,
  date: string,
  time: string,
  patientId?: string,
): Promise<{ holdId: string; expiresAt: string; message: string }> => {
  const response = await api.post("/api/appointments/slots/hold", null, {
    params: { doctorId, date, time, ...(patientId ? { patientId } : {}) },
  });
  return response.data;
};

export const releaseSlotHold = async (
  doctorId: string,
  date: string,
  time: string,
  patientId?: string,
): Promise<void> => {
  await api.delete("/api/appointments/slots/hold", {
    params: { doctorId, date, time, ...(patientId ? { patientId } : {}) },
  });
};

export const getAppointmentsByReceptionist = getAllAppointments;

export const AppointmentService = {
  createAppointment,
  getAppointmentById,
  getAllAppointments,
  updateAppointment,
  updateAppointmentAsPatient,
  deleteAppointment,
  getTodayAppointments,
  getAppointmentsByDoctor,
  getAppointmentsByPatient,
  getAvailableSlots,
  getDoctorQueueStatus: async (doctorId: string, _date?: string) => {
    const response = await api.get(`/api/queue/doctor/${doctorId}`);
    return response.data;
  },
  addWalkInToQueue: async (data: any) => {
    const response = await api.post("/api/appointments", data);
    return response.data;
  },
};
