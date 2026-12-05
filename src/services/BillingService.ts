import api from "./api";


// =========================================================
// BILLING RESPONSE
// =========================================================

export interface BillingResponse {
  id: string;

  appointmentId: string;

  patientId: string;

  patientName: string;

  doctorName: string;

  amount: number;

  paymentStatus: string;

  paymentMethod: string | null;

  invoiceNumber: string;

  billingDate: string;

  paymentDate: string | null;
}


// =========================================================
// GET PATIENT BILLINGS
// =========================================================

export const getPatientBillings = async (
  patientId: string,
): Promise<BillingResponse[]> => {

  const response =
    await api.get<BillingResponse[]>(
      `/api/billing/patient/${patientId}`,
    );

  return response.data;
};


// =========================================================
// PAY BILLING
// =========================================================

export const payBilling = async (
  billingId: string,
  paymentMethod: string,
): Promise<BillingResponse> => {

  const response =
    await api.post<BillingResponse>(
      `/api/billing/${billingId}/pay`,
      {
        paymentMethod,
      },
    );

  return response.data;
};


// =========================================================
// GET BILLING BY ID
// =========================================================

export const getBillingById = async (
  billingId: string,
): Promise<BillingResponse> => {

  const response =
    await api.get<BillingResponse>(
      `/api/billing/${billingId}`,
    );

  return response.data;
};


// =========================================================
// GET RECEIPT PDF
// =========================================================

export const getBillingReceipt = async (
  billingId: string,
): Promise<ArrayBuffer> => {

  const response =
    await api.get<ArrayBuffer>(
      `/api/billing/${billingId}/receipt`,
      {
        responseType: "arraybuffer",
      },
    );

  return response.data;
};
