/**
 * Finance API Service
 *
 * Handles finance dashboard operations, reconciliation, and reports.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface ReconciliationRecord {
  id: string;
  payment_id?: string;
  invoice_id?: string;
  amount: number;
  status: string;
  reconciled_at?: string;
  created_at?: string;
  payments?: { reference_number?: string; amount?: number };
  invoices?: { invoice_number?: string; total_amount?: number };
}

export interface FinanceReportData {
  totalRevenue: number;
  totalExpenses: number;
  outstandingFees: number;
  collectionRate: number;
}

export interface PaymentSummary {
  id: string;
  amount: number;
  payment_date: string;
  payment_method?: string;
  status: string;
  student_id?: string;
}

export interface InvoiceSummary {
  id: string;
  invoice_number: string;
  total_amount: number;
  paid_amount: number;
  status: string;
  due_date?: string;
}

// ============================================================================
// RECENT INVOICES & PAYMENTS (Dashboard)
// ============================================================================

export interface RecentInvoice {
  id: string;
  invoice_number: string;
  total_amount: number;
  status: string;
  due_date: string | null;
  created_at: string;
  students?: { first_name: string; last_name: string } | null;
}

export interface RecentPayment {
  id: string;
  amount: number;
  payment_date: string;
  payment_method: string | null;
  status: string;
  receipt_number: string | null;
  students?: { first_name: string; last_name: string } | null;
}

/**
 * Fetch recent invoices for dashboard display
 */
export async function fetchRecentInvoices(
  _tenantId?: string,
  limit = 10
): Promise<RecentInvoice[]> {
  const { data } = await backendApi.get<RecentInvoice[]>('/finance/invoices/recent', {
    params: { limit },
  });
  return data;
}

/**
 * Fetch recent payments for dashboard display
 */
export async function fetchRecentPayments(
  _tenantId?: string,
  limit = 10
): Promise<RecentPayment[]> {
  const { data } = await backendApi.get<RecentPayment[]>('/finance/payments/recent', {
    params: { limit },
  });
  return data;
}

// ============================================================================
// RECONCILIATION
// ============================================================================

/**
 * Fetch unreconciled payments
 */
export async function fetchUnreconciledPayments(
  _tenantId?: string
): Promise<PaymentSummary[]> {
  const { data } = await backendApi.get<PaymentSummary[]>(
    '/finance/payments/unreconciled'
  );
  return data;
}

/**
 * Fetch unreconciled invoices
 */
export async function fetchUnreconciledInvoices(
  _tenantId?: string
): Promise<InvoiceSummary[]> {
  const { data } = await backendApi.get<InvoiceSummary[]>('/finance/invoices/unreconciled');
  return data;
}

/**
 * Fetch reconciliation history
 */
export async function fetchReconciliationHistory(
  _tenantId?: string,
  limit = 50
): Promise<ReconciliationRecord[]> {
  const { data } = await backendApi.get<ReconciliationRecord[]>(
    '/finance/reconciliation/history',
    { params: { limit } }
  );
  return data;
}

/**
 * Reconcile payment with invoice
 */
export async function reconcilePayment(
  paymentId: string,
  invoiceId: string,
  amount: number
): Promise<ReconciliationRecord> {
  const { data } = await backendApi.post<ReconciliationRecord>('/finance/reconciliation', {
    paymentId,
    invoiceId,
    amount,
  });
  return data;
}

// ============================================================================
// FINANCE REPORTS
// ============================================================================

/**
 * Fetch finance dashboard summary
 */
export async function fetchFinanceSummary(
  _tenantId: string,
  startDate: string,
  endDate: string
): Promise<FinanceReportData> {
  const { data } = await backendApi.get<FinanceReportData>('/finance/summary', {
    params: { startDate, endDate },
  });
  return data;
}

/**
 * Fetch payment breakdown by method
 */
export async function fetchPaymentsByMethod(
  _tenantId: string,
  startDate: string,
  endDate: string
) {
  const { data } = await backendApi.get('/finance/payments/by-method', {
    params: { startDate, endDate },
  });
  return data;
}

/**
 * Fetch fee collection by grade/class
 */
export async function fetchFeeCollectionByGrade(_tenantId?: string) {
  const { data } = await backendApi.get('/finance/collection/by-grade');
  return data;
}

// ============================================================================
// RECONCILIATION PAGE
// ============================================================================

export interface UnmatchedPayment {
  id: string;
  receipt_number: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  payment_reference: string | null;
  status: string;
  student_id: string;
  students?: {
    first_name: string;
    last_name: string;
    admission_number: string;
  } | null;
}

export interface UnpaidInvoice {
  id: string;
  invoice_number: string;
  total_amount: number;
  amount_paid: number | null;
  balance: number | null;
  due_date: string;
  status: string;
  student_id: string;
  students?: {
    first_name: string;
    last_name: string;
    admission_number: string;
  } | null;
}

export interface StudentInvoiceForMatch {
  id: string;
  invoice_number: string;
  total_amount: number;
  balance: number | null;
  amount_paid: number | null;
  due_date: string;
}

/**
 * Fetch unmatched payments
 */
export async function fetchUnmatchedPayments(
  _tenantId?: string
): Promise<UnmatchedPayment[]> {
  const { data } = await backendApi.get<UnmatchedPayment[]>('/finance/payments/unmatched');
  return data;
}

/**
 * Fetch unpaid invoices
 */
export async function fetchUnpaidInvoices(_tenantId?: string): Promise<UnpaidInvoice[]> {
  const { data } = await backendApi.get<UnpaidInvoice[]>('/finance/invoices/unpaid');
  return data;
}

/**
 * Fetch unpaid invoices for a specific student
 */
export async function fetchStudentInvoicesForMatch(
  studentId: string
): Promise<StudentInvoiceForMatch[]> {
  const { data } = await backendApi.get<StudentInvoiceForMatch[]>(
    `/finance/students/${studentId}/invoices/unpaid`
  );
  return data;
}

/**
 * Match payment to invoice
 */
export async function matchPaymentToInvoice(
  paymentId: string,
  invoiceId: string
): Promise<void> {
  await backendApi.post('/finance/reconciliation/match', { paymentId, invoiceId });
}

// ============================================================================
// INVOICES CRUD
// ============================================================================

export interface InvoiceInput {
  student_id: string;
  total_amount: number;
  due_date: string;
  description?: string;
  items?: Array<{ description: string; amount: number }>;
}

export async function createInvoice(input: InvoiceInput) {
  const { data } = await backendApi.post('/finance/invoices', input);
  return data;
}

export async function fetchInvoices(params?: {
  status?: string;
  studentId?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
}) {
  const { data } = await backendApi.get('/finance/invoices', { params });
  return data;
}

export async function fetchInvoiceById(id: string) {
  const { data } = await backendApi.get(`/finance/invoices/${id}`);
  return data;
}

export async function updateInvoice(id: string, input: Partial<InvoiceInput>) {
  const { data } = await backendApi.patch(`/finance/invoices/${id}`, input);
  return data;
}

export async function deleteInvoice(id: string): Promise<void> {
  await backendApi.delete(`/finance/invoices/${id}`);
}

// ============================================================================
// PAYMENTS CRUD
// ============================================================================

export interface PaymentInput {
  invoice_id?: string;
  student_id: string;
  amount: number;
  payment_method: string;
  payment_reference?: string;
}

export async function recordPayment(input: PaymentInput) {
  const { data } = await backendApi.post('/finance/payments', input);
  return data;
}

export async function fetchPayments(params?: {
  status?: string;
  paymentMethod?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
}) {
  const { data } = await backendApi.get('/finance/payments', { params });
  return data;
}

export async function fetchPaymentById(id: string) {
  const { data } = await backendApi.get(`/finance/payments/${id}`);
  return data;
}

// ============================================================================
// FEE TYPES & STRUCTURES
// ============================================================================

export interface FeeType {
  id: string;
  name: string;
  category: string;
  description?: string;
  is_recurring: boolean;
  is_active: boolean;
}

export async function fetchFeeTypes(): Promise<FeeType[]> {
  const { data } = await backendApi.get<FeeType[]>('/finance/fee-types');
  return data;
}

export async function createFeeType(input: Omit<FeeType, 'id'>): Promise<FeeType> {
  const { data } = await backendApi.post<FeeType>('/finance/fee-types', input);
  return data;
}

export async function updateFeeType(id: string, input: Partial<FeeType>): Promise<FeeType> {
  const { data } = await backendApi.patch<FeeType>(`/finance/fee-types/${id}`, input);
  return data;
}

export async function deleteFeeType(id: string): Promise<void> {
  await backendApi.delete(`/finance/fee-types/${id}`);
}

// ============================================================================
// REFUNDS
// ============================================================================

export interface RefundInput {
  payment_id: string;
  amount: number;
  reason: string;
}

export async function processRefund(input: RefundInput) {
  const { data } = await backendApi.post('/finance/refunds', input);
  return data;
}

export async function fetchRefunds(params?: { status?: string; limit?: number }) {
  const { data } = await backendApi.get('/finance/refunds', { params });
  return data;
}

// ============================================================================
// RECONCILIATION EXTENDED
// ============================================================================

export async function fetchUnpaidInvoicesForReconciliation(
  _tenantId?: string
): Promise<UnpaidInvoice[]> {
  const { data } = await backendApi.get<UnpaidInvoice[]>('/finance/invoices/unpaid');
  return data;
}

export interface AutoMatchResult {
  matched: number;
  unmatched: number;
  errors?: string[];
}

export async function autoMatchPayments(_tenantId?: string): Promise<AutoMatchResult> {
  const { data } = await backendApi.post<AutoMatchResult>('/finance/reconciliation/auto-match');
  return data;
}
