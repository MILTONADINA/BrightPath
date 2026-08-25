/** Financial API — Payments, Gateways & Mobile Money */

import { backendApi } from "../backend-api-client";
import axios from "axios";
import { fetchAllRows } from "../pagination";
import { toExactMoneyString } from "@/lib/exact-money";
import type {
  Payment,
  RecordPaymentInput,
  DuplicatePaymentResult,
  PaymentPlanWithDetails,
  PaymentPlan,
} from "./types";
import { fetchAllPaymentRows, type PaymentListParams } from "./payment-pages";
export { fetchPaymentsPage } from "./payment-pages";
export {
  fetchPaymentHistoryForTimeline,
  fetchPaymentsByInvoiceIds,
} from "./payment-history-helper";
export type { PaymentHistoryPage } from "./payment-history-helper";

/**
 * Record a payment
 */
export async function recordPayment(
  input: RecordPaymentInput,
  _userId: string,
) {
  const { data } = await backendApi.post<Payment>("/finance/payments", input);
  return data;
}

/**
 * Fetch payments for a student
 */
export async function fetchStudentPayments(studentId: string) {
  return fetchAllPaymentRows({ student_id: studentId });
}

// Fetch single payment by ID
export async function getPaymentById(id: string): Promise<Payment | null> {
  try {
    const { data } = await backendApi.get<Payment>(
      `/finance/payer/payments/${id}`,
    );
    return data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404)
      return null;
    throw error;
  }
}

export function fetchPayments(params?: PaymentListParams) {
  return fetchAllPaymentRows(params);
}

export async function recordPaymentFromHook(input: RecordPaymentInput) {
  const { data } = await backendApi.post("/finance/payments", input);
  return data;
}

export type PaymentExportRow = Payment & {
  students?: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    admission_number: string | null;
  } | null;
  invoices?: { invoice_number: string } | null;
};

export async function fetchPaymentsForExport(params?: {
  fromDate?: string;
  toDate?: string;
  status?: string;
  method?: string;
}) {
  return fetchAllRows<PaymentExportRow>(
    (after) =>
      backendApi.get<PaymentExportRow[]>("/finance/payments/export-page", {
        params: {
          ...(params?.fromDate ? { start_date: params.fromDate } : {}),
          ...(params?.toDate ? { end_date: params.toDate } : {}),
          ...(params?.status ? { status: params.status } : {}),
          ...(params?.method ? { method: params.method } : {}),
          limit: 100,
          ...(after ? { after } : {}),
        },
      }),
    { resource: "Payment export" },
  );
}

export async function fetchPaymentById(id: string) {
  const { data } = await backendApi.get(`/finance/payments/${id}`);
  return data;
}

/** PATCH body for UpdatePaymentDto — `amount` is @IsExactMoney, so a STRING. */
export type UpdatePaymentInput = Partial<Omit<Payment, "amount">> & {
  amount?: string;
};
export async function updatePayment(id: string, input: UpdatePaymentInput) {
  const { data } = await backendApi.patch<Payment>(
    `/finance/payments/${id}`,
    input,
  );
  return data;
}

export async function getPaymentsByInvoice(invoiceId: string) {
  const { data } = await backendApi.get(
    `/finance/invoices/${invoiceId}/payments`,
  );
  return data;
}

export async function createPendingPayment(input: {
  invoiceId: string;
  /** CreatePendingPaymentDto.amount is @IsExactMoney — exact decimal string. */
  amount: string;
  paymentIntentId: string;
}): Promise<string> {
  const { data } = await backendApi.post<{ paymentId: string }>(
    "/finance/payments/pending",
    input,
  );
  return data.paymentId;
}

// PDF & Email
export async function generateReceiptPDF(paymentId: string): Promise<string> {
  const { data } = await backendApi.get<{ url: string }>(
    `/finance/payer/payments/${paymentId}/receipt`,
  );
  return data.url;
}

export async function generateStudentReceiptPDF(
  studentId: string,
  paymentId: string,
): Promise<string> {
  const { data } = await backendApi.get<{ url: string }>(
    `/finance/students/${studentId}/payments/${paymentId}/receipt-pdf`,
  );
  return data.url;
}

export interface ReceiptEmailDeliveryResult {
  sent: boolean;
  message?: string;
}

export async function sendReceiptEmail(
  paymentId: string,
  recipientEmail: string,
): Promise<ReceiptEmailDeliveryResult> {
  const { data } = await backendApi.post<ReceiptEmailDeliveryResult>(
    "/finance/receipts/email",
    { paymentId, recipientEmail },
  );
  return data;
}

// Receipt Verification
export async function verifyReceipt(
  receiptId: string,
  input: { status: string; notes: string; verifiedBy?: string },
): Promise<void> {
  await backendApi.patch(`/finance/receipts/${receiptId}/verify`, input);
}

export async function verifyReceiptUniquenessViaBackend(
  receiptNumber: string,
): Promise<boolean> {
  const { data } = await backendApi.post<{ unique: boolean }>(
    "/finance/payments/verify-receipt",
    { receipt_number: receiptNumber },
  );
  return data.unique;
}

// Duplicate Check — INV-TRUTH-001. `null` means one thing only: the backend
// looked and found no earlier payment with this transaction id. A lookup that never completed (500,
// or 403 outside FIN_ROLES) must not flatten into that null —
// DuplicatePaymentDetector warns only on a truthy result, so swallowing the
// failure answered "no duplicate" from no evidence and a clerk recorded a second
// payment for an already-credited M-Pesa transaction. Callers fail closed on the
// rejection rather than read silence as an all-clear.
export async function checkDuplicatePayment(
  transactionId: string,
  paymentMethod: string,
): Promise<DuplicatePaymentResult | null> {
  const { data } = await backendApi.get<DuplicatePaymentResult | null>(
    "/finance/payments/check-duplicate",
    { params: { transactionId, paymentMethod } },
  );
  return data ?? null;
}

// Gateway initiations (exact-decimal-string money) live in their own module
// so this file stays under the 300-line portal cap; re-exported for callers
// that import from `@/lib/api/financial`.
export * from "./payment-initiations";

// Payment Plans
export async function fetchPaymentPlansWithDetails(): Promise<
  PaymentPlanWithDetails[]
> {
  const { data } = await backendApi.get<PaymentPlanWithDetails[]>(
    "/finance/payment-plans/detailed",
  );
  return data;
}

export async function fetchPaymentPlans(
  studentId?: string,
): Promise<PaymentPlan[]> {
  const { data } = await backendApi.get<PaymentPlan[]>(
    "/finance/payment-plans",
    {
      params: studentId ? { studentId } : undefined,
    },
  );
  return data;
}

// Aligned to CreatePaymentPlanDto (backend/src/finance/dto/create-payment-plan.dto.ts):
// camelCase keys only, no `status` (server-derived). tenant_id is resolved
// server-side from req.user — never sent by the portal.
// INV-MONEY-002: `totalAmount` is @IsExactMoney — an exact decimal STRING. It
// feeds the backend's installment cents-math, so a float that cannot be carried
// exactly must fail here, not be rounded into a schedule.
export interface CreatePaymentPlanInput {
  studentId: string;
  totalAmount: string;
  installmentsCount: number;
  frequency: string;
  startDate: string;
  currency: string;
}

export async function createPaymentPlan(
  plan: CreatePaymentPlanInput,
): Promise<PaymentPlan> {
  const { data } = await backendApi.post<PaymentPlan>(
    "/finance/payment-plans",
    {
      ...plan,
      totalAmount: toExactMoneyString(plan.totalAmount, "totalAmount"),
    },
  );
  return data;
}

export async function updatePaymentPlanProgress(
  planId: string,
  installmentIndex: number,
  status: "paid",
): Promise<PaymentPlan> {
  const { data } = await backendApi.patch<PaymentPlan>(
    `/finance/payment-plans/${planId}/installments/${installmentIndex}`,
    { status },
  );
  return data;
}

export * from "./payment-analytics";
