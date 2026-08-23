/**
 * Financial API — Payments, Gateways & Mobile Money
 */

import { backendApi } from '../backend-api-client';
import { fetchAllRows } from '../pagination';
import type {
  Payment, RecordPaymentInput, MpesaPaymentInput, MpesaPaymentResult,
  StripePaymentIntentResult, MobileMoneyPaymentResult,
  DuplicatePaymentResult, PaymentPlanWithDetails, PaymentHistoryItem,
  PaymentPlan,
} from './types';

/**
 * Record a payment
 */
export async function recordPayment(input: RecordPaymentInput, _userId: string) {
    const { data } = await backendApi.post<Payment>('/finance/payments', input);
    return data;
}

/**
 * Fetch payments for a student
 */
export async function fetchStudentPayments(studentId: string) {
    const { data } = await backendApi.get<Payment[]>('/finance/payments', {
        params: { student_id: studentId }
    });
    return data;
}

// Fetch single payment by ID
export async function getPaymentById(id: string): Promise<Payment | null> {
  try {
    const { data } = await backendApi.get<Payment>(`/finance/payments/${id}`);
    return data;
  } catch {
    return null;
  }
}

export async function fetchPayments(params?: {
  status?: string;
  // Backend reads @Query('method') / @Query('student_id'); send those names.
  method?: string;
  student_id?: string;
  // Legacy/optional filters accepted for caller compatibility. The backend
  // payments-list DTO only honors status / method / student_id, so map the
  // common camelCase studentId alias and drop the rest before sending to avoid
  // a forbidNonWhitelisted 400.
  studentId?: string;
  startDate?: string;
  endDate?: string;
}) {
  const query: Record<string, string> = {};
  if (params?.status) query.status = params.status;
  if (params?.method) query.method = params.method;
  const studentId = params?.student_id ?? params?.studentId;
  if (studentId) query.student_id = studentId;
  const { data } = await backendApi.get('/finance/payments', { params: query });
  return data;
}

export async function recordPaymentFromHook(input: RecordPaymentInput) {
  const { data } = await backendApi.post('/finance/payments', input);
  return data;
}

export async function fetchPaymentsForExport(params?: { fromDate?: string; toDate?: string }) {
  return fetchAllRows<Payment>((after) =>
    backendApi.get<Payment[]>('/finance/payments/export-page', {
      params: {
        ...(params?.fromDate ? { start_date: params.fromDate } : {}),
        ...(params?.toDate ? { end_date: params.toDate } : {}),
        limit: 100,
        ...(after ? { after } : {}),
      },
    })
  );
}

export async function fetchPaymentById(id: string) {
  const { data } = await backendApi.get(`/finance/payments/${id}`);
  return data;
}

export async function updatePayment(id: string, input: Partial<Payment>) {
  const { data } = await backendApi.patch<Payment>(`/finance/payments/${id}`, input);
  return data;
}

export async function getPaymentsByInvoice(invoiceId: string) {
  const { data } = await backendApi.get(`/finance/invoices/${invoiceId}/payments`);
  return data;
}

export async function createPendingPayment(input: {
  invoiceId: string;
  amount: number;
  paymentIntentId: string;
}): Promise<string> {
  const { data } = await backendApi.post<{ paymentId: string }>('/finance/payments/pending', input);
  return data.paymentId;
}

/**
 * Fetch payments by invoice IDs
 */
export async function fetchPaymentsByInvoiceIds(invoiceIds: string[]) {
  const { data } = await backendApi.get('/finance/payments/by-invoices', {
    params: { invoiceIds: invoiceIds.join(',') },
  });
  return data;
}

// PDF & Email
export async function generateReceiptPDF(paymentId: string): Promise<string> {
  const { data } = await backendApi.post<{ url: string }>('/finance/receipts/pdf', { paymentId });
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
    '/finance/receipts/email',
    { paymentId, recipientEmail },
  );
  return data;
}

// Receipt Verification
export async function verifyReceipt(
  receiptId: string,
  input: { status: string; notes: string; verifiedBy?: string }
): Promise<void> {
  await backendApi.patch(`/finance/receipts/${receiptId}/verify`, input);
}

export async function verifyReceiptUniquenessViaBackend(
  receiptNumber: string
): Promise<boolean> {
  const { data } = await backendApi.post<{ unique: boolean }>(
    '/finance/payments/verify-receipt',
    { receipt_number: receiptNumber }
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
  paymentMethod: string
): Promise<DuplicatePaymentResult | null> {
  const { data } = await backendApi.get<DuplicatePaymentResult | null>(
    '/finance/payments/check-duplicate',
    { params: { transactionId, paymentMethod } }
  );
  return data ?? null;
}

// M-Pesa
export async function initiateMpesaPayment(input: MpesaPaymentInput): Promise<MpesaPaymentResult> {
  const { data } = await backendApi.post<MpesaPaymentResult>('/finance/mpesa/initiate', input);
  return data;
}

// Stripe
export async function createStripePaymentIntent(
  invoiceId: string,
  amount: number
): Promise<StripePaymentIntentResult> {
  const { data } = await backendApi.post<StripePaymentIntentResult>('/finance/stripe/create-intent', {
    invoiceId,
    amount,
  });
  return data;
}

// MTN / Airtel
// Body must match MobileMoneyInitiateDto exactly (invoiceId UUID, phone,
// amount>=1, reference). The DTO has NO `currency` field, so the global
// forbidNonWhitelisted ValidationPipe 400s any stray key — the caller maps
// phoneNumber->phone and passes the invoice balance as amount + a reference.
export async function initiateMTNPayment(
  invoiceId: string,
  phone: string,
  amount: number,
  reference: string
): Promise<MobileMoneyPaymentResult> {
  const { data } = await backendApi.post<MobileMoneyPaymentResult>(
    '/finance/payments/mtn/initiate',
    { invoiceId, phone, amount, reference }
  );
  return data;
}

export async function initiateAirtelPayment(
  invoiceId: string,
  phone: string,
  amount: number,
  reference: string
): Promise<MobileMoneyPaymentResult> {
  const { data } = await backendApi.post<MobileMoneyPaymentResult>(
    '/finance/payments/airtel/initiate',
    { invoiceId, phone, amount, reference }
  );
  return data;
}

// Payment Plans
export async function fetchPaymentPlansWithDetails(): Promise<PaymentPlanWithDetails[]> {
  const { data } = await backendApi.get<PaymentPlanWithDetails[]>(
    '/finance/payment-plans/detailed'
  );
  return data;
}

export async function fetchPaymentHistoryForTimeline(params: {
  studentId?: string;
  invoiceId?: string;
  limit?: number;
}): Promise<PaymentHistoryItem[]> {
  // The timeline is a PARENT/STUDENT surface, so it reads the student-scoped
  // route guarded by ParentChildGuard (NOT the admin-only /finance/payments
  // list, which 403s a parent). The old /finance/payments/history path had no
  // backend controller and always 404'd → empty timeline for real payers.
  if (params.studentId) {
    const query: Record<string, string | number> = {};
    if (params.invoiceId) query.invoiceId = params.invoiceId;
    if (params.limit) query.limit = params.limit;
    const { data } = await backendApi.get<unknown>(
      `/finance/students/${params.studentId}/payments`,
      { params: query }
    );
    // INV-CONTRACT-004: the shared transport unwraps `{success,data}` here, so
    // only the resulting row array is valid; reject a raw envelope/other shape.
    if (!Array.isArray(data)) throw new Error('Invalid payment-history response');
    return data as PaymentHistoryItem[];
  }
  // Invoice-only lookups fall back to the parent-accessible by-invoices route.
  if (params.invoiceId) {
    const rows = await fetchPaymentsByInvoiceIds([params.invoiceId]);
    return Array.isArray(rows) ? (rows as PaymentHistoryItem[]) : [];
  }
  return [];
}

export async function fetchPaymentPlans(studentId?: string): Promise<PaymentPlan[]> {
  const { data } = await backendApi.get<PaymentPlan[]>('/finance/payment-plans', {
    params: studentId ? { studentId } : undefined,
  });
  return data;
}

// Aligned to CreatePaymentPlanDto (backend/src/finance/dto/create-payment-plan.dto.ts):
// camelCase keys only, no `status` (server-derived). tenant_id is resolved
// server-side from req.user — never sent by the portal.
export interface CreatePaymentPlanInput {
  studentId: string;
  totalAmount: number;
  installmentsCount: number;
  frequency: string;
  startDate: string;
  currency: string;
}

export async function createPaymentPlan(
  plan: CreatePaymentPlanInput
): Promise<PaymentPlan> {
  const { data } = await backendApi.post<PaymentPlan>('/finance/payment-plans', plan);
  return data;
}

export async function updatePaymentPlanProgress(
  planId: string,
  installmentIndex: number,
  status: 'paid'
): Promise<PaymentPlan> {
  const { data } = await backendApi.patch<PaymentPlan>(
    `/finance/payment-plans/${planId}/installments/${installmentIndex}`,
    { status }
  );
  return data;
}

export * from './payment-analytics';
