/**
 * Bursar API Service
 *
 * Handles invoices, payments, and financial statistics.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export type InvoiceStatus = 'pending' | 'partial' | 'paid' | 'overdue' | 'cancelled';

export interface StudentInfo {
  first_name: string;
  last_name: string;
  admission_number?: string;
}

export interface Invoice {
  id: string;
  tenant_id: string;
  student_id: string;
  amount: number;
  paid_amount: number;
  status: InvoiceStatus;
  due_date?: string | null;
  created_at: string;
  updated_at: string;
  students?: StudentInfo;
}

export interface Payment {
  id: string;
  tenant_id: string;
  invoice_id?: string | null;
  student_id: string;
  amount: number;
  payment_method?: string | null;
  reference_number?: string | null;
  status?: string;
  created_at: string;
  students?: StudentInfo;
}

export interface BursarStats {
  totalExpected: number;
  totalCollected: number;
  outstanding: number;
  collectionRate: number;
  paidInvoices: number;
  pendingInvoices: number;
  todayCollections: number;
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Fetch bursar dashboard statistics.
 */
export async function fetchBursarStats(): Promise<BursarStats> {
  const { data } = await backendApi.get<BursarStats>('/finance/stats');
  return data;
}

// ============================================================================
// PAYMENTS
// ============================================================================

/**
 * Fetch recent payments.
 */
export async function fetchRecentPayments(limit = 20): Promise<Payment[]> {
  const { data } = await backendApi.get<Payment[]>('/finance/payments', {
    params: { limit },
  });
  return data;
}

/**
 * Fetch all payments with optional filters.
 */
export async function fetchPayments(
  studentId?: string,
  status?: string,
  method?: string
): Promise<Payment[]> {
  const { data } = await backendApi.get<Payment[]>('/finance/payments', {
    params: { student_id: studentId, status, method },
  });
  return data;
}

/**
 * Create a payment.
 */
export async function createPayment(
  input: Omit<Payment, 'id' | 'tenant_id' | 'created_at' | 'students'>
): Promise<Payment> {
  const { data } = await backendApi.post<Payment>('/finance/payments', input);
  return data;
}

/**
 * Reconcile a payment.
 */
export async function reconcilePayment(
  paymentId: string,
  receiptNumber: string
): Promise<Payment> {
  const { data } = await backendApi.post<Payment>(
    `/finance/payments/${paymentId}/reconcile`,
    { receiptNumber }
  );
  return data;
}

// ============================================================================
// INVOICES
// ============================================================================

/**
 * Fetch outstanding accounts (invoices with pending/partial/overdue status).
 */
export async function fetchOutstandingAccounts(limit = 20): Promise<Invoice[]> {
  const { data } = await backendApi.get<Invoice[]>('/finance/invoices', {
    params: { status: 'pending,partial,overdue', limit },
  });
  return data;
}

/**
 * Fetch all invoices with optional filters.
 */
export async function fetchInvoices(
  studentId?: string,
  status?: string
): Promise<Invoice[]> {
  const { data } = await backendApi.get<Invoice[]>('/finance/invoices', {
    params: { student_id: studentId, status },
  });
  return data;
}

/**
 * Fetch a single invoice by ID.
 */
export async function fetchInvoiceById(id: string): Promise<Invoice> {
  const { data } = await backendApi.get<Invoice>(`/finance/invoices/${id}`);
  return data;
}

/**
 * Create an invoice.
 */
export async function createInvoice(
  input: Omit<Invoice, 'id' | 'tenant_id' | 'paid_amount' | 'status' | 'created_at' | 'updated_at' | 'students'>
): Promise<Invoice> {
  const { data } = await backendApi.post<Invoice>('/finance/invoices', input);
  return data;
}

/**
 * Update an invoice.
 */
export async function updateInvoice(
  id: string,
  input: Partial<Invoice>
): Promise<Invoice> {
  const { data } = await backendApi.patch<Invoice>(
    `/finance/invoices/${id}`,
    input
  );
  return data;
}

// ============================================================================
// STUDENT FINANCIAL SUMMARY
// ============================================================================

export interface StudentFinancialSummary {
  totalDue: number;
  totalPaid: number;
  balance: number;
  invoices: Invoice[];
  payments: Payment[];
}

/**
 * Get student financial summary.
 */
export async function getStudentFinancialSummary(
  studentId: string
): Promise<StudentFinancialSummary> {
  const { data } = await backendApi.get<StudentFinancialSummary>(
    `/finance/students/${studentId}/summary`
  );
  return data;
}
