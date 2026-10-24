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
  consultationMode?: string;
  remarks?: string;
  reasonForVisit?: string;
}

export interface PatientAppointmentRequest {
  appointmentDate?: string;
  appointmentTime?: string;
  consultationMode?: string;
  remarks?: string;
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
  const payload = {
    ...data,
    remarks: data.remarks ?? data.reasonForVisit,
    appointmentType: data.appointmentType || "WALK_IN",
    consultationMode: data.consultationMode || "OPD",
  };

  const headers: Record<string, string> = {};
  if (data?.hospitalId) {
    headers["X-Hospital-Id"] = data.hospitalId;
  }

  const response = await api.post<AppointmentResponse>(
    "/api/appointments",
    payload,
    { headers }
  );

  return response.data;
};

export const getAvailableSlots = async (
  doctorId: string,
  date: string,
): Promise<string[]> => {
  if (!doctorId || !date) {
    return [];
  }

  const response = await api.get<string[]>(
    "/api/appointments/slots",
    {
      params: {
        doctorId,
        date,
      },
    },
  );

  /*
   * Backend returns LocalTime as HH:mm:ss.
   * The UI uses HH:mm.
   *
   * Normalize here so every portal uses the same format.
   */
  return (response.data ?? []).map((time) =>
    String(time).slice(0, 5),
  );
};

export const getAppointmentById = async (
  id: string,
): Promise<AppointmentResponse> => {
  const response = await api.get<AppointmentResponse>(
    `/api/appointments/${id}`,
  );

  return response.data;
};

export const getAllAppointments = async (): Promise<
  AppointmentResponse[]
> => {
  const response = await api.get<AppointmentResponse[]>(
    "/api/appointments",
  );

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

/*
 * Patient-specific update endpoint.
 *
 * IMPORTANT:
 * Patients must NOT use PUT /api/appointments/{id}.
 * That endpoint is for ADMIN/RECEPTIONIST.
 */
export const updateAppointmentAsPatient = async (
  id: string,
  data: PatientAppointmentRequest,
): Promise<AppointmentResponse> => {
  const response = await api.put<AppointmentResponse>(
    `/api/appointments/patient/${id}`,
    data,
  );

  return response.data;
};

export const deleteAppointment = async (
  id: string,
): Promise<string> => {
  const response = await api.delete<string>(
    `/api/appointments/${id}`,
  );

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

export const getDoctorQueueStatus = async (
  doctorId: string,
  date?: string
): Promise<any> => {
  const response = await api.get(`/api/queue/doctor/${doctorId}`, {
    params: { date: date || new Date().toISOString().split("T")[0] },
  });
  return response.data;
};

export const addWalkInToQueue = async (data: {
  patientId: string;
  doctorId: string;
  departmentId?: string;
  reason?: string;
}): Promise<any> => {
  const response = await api.post("/api/appointments", {
    ...data,
    appointmentType: "WALK_IN",
    remarks: data.reason || "Walk-in Consultation",
    appointmentDate: new Date().toISOString().split("T")[0],
  });
  return response.data;
};

export const getAppointmentsByReceptionist = async (): Promise<AppointmentResponse[]> => {
  const response = await api.get<AppointmentResponse[]>("/api/appointments");
  return response.data;
};

export const AppointmentService = {
  createAppointment,
  getAvailableSlots,
  getAppointmentById,
  getAllAppointments,
  updateAppointment,
  updateAppointmentAsPatient,
  deleteAppointment,
  getTodayAppointments,
  getAppointmentsByDoctor,
  getAppointmentsByPatient,
  getAppointmentsByReceptionist,
  getDoctorQueueStatus,
  addWalkInToQueue,
};

export default AppointmentService;