/**
 * Finance API - Dashboard, Reconciliation & Reports
 */

import { backendApi } from '../backendApi';
import { toExactMoneyString } from '@/lib/exact-money';

// ============================================================================
// TYPES
// ============================================================================

export interface ReconciliationRecord {
  id: string; payment_id?: string; invoice_id?: string; amount: number; status: string;
  reconciled_at?: string; created_at?: string;
  payments?: { reference_number?: string; amount?: number };
  invoices?: { invoice_number?: string; total_amount?: number };
}

// Matches the backend GET /finance/summary (invoicesService.getStats) shape.
export interface FinanceReportData {
  /** ISO-4217 unit the aggregate is scoped to; null when the server named none. */
  currency?: string | null;
  totalInvoiced: number;
  totalCollected: number;
  totalPending: number;
  totalInvoices: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
}

export interface PaymentSummary { id: string; amount: number; payment_date: string; payment_method?: string; status: string; student_id?: string; }

export interface InvoiceSummary { id: string; invoice_number: string; total_amount: number; paid_amount: number; status: string; due_date?: string; }

// ============================================================================
// RECENT INVOICES & PAYMENTS (Dashboard)
// ============================================================================

// `currency` on both: neither findRecent uses a `select`, so every scalar
// column is on the wire. The dashboard TILES already state the tenant's unit
// (invoice-stats.helper narrows them to ONE currency); the table and the
// payments card beneath them are NOT currency-filtered at all, so they must
// carry each row's own.
export interface RecentInvoice {
  id: string; invoice_number: string; total_amount: number; amount_paid?: number | null; status: string;
  currency?: string | null;
  due_date: string | null; created_at: string;
  students?: { first_name: string; last_name: string } | null;
}

export interface RecentPayment {
  id: string; amount: number; payment_date: string; payment_method: string | null;
  status: string; receipt_number: string | null;
  currency?: string | null;
  students?: { first_name: string; last_name: string } | null;
  invoices?: { invoice_number: string } | null;
}

export async function fetchRecentInvoices(_tenantId?: string, limit = 10): Promise<RecentInvoice[]> {
  const { data } = await backendApi.get<RecentInvoice[]>('/finance/invoices/recent', { params: { limit } }); return data;
}

export async function fetchRecentPayments(_tenantId?: string, limit = 10): Promise<RecentPayment[]> {
  const { data } = await backendApi.get<RecentPayment[]>('/finance/payments/recent', { params: { limit } }); return data;
}

// ============================================================================
// RECONCILIATION
// ============================================================================

export async function fetchUnreconciledPayments(_tenantId?: string): Promise<PaymentSummary[]> {
  const { data } = await backendApi.get<PaymentSummary[]>('/finance/payments/unreconciled'); return data;
}

export async function fetchUnreconciledInvoices(_tenantId?: string): Promise<InvoiceSummary[]> {
  const { data } = await backendApi.get<InvoiceSummary[]>('/finance/invoices/unreconciled'); return data;
}

export async function fetchReconciliationHistory(_tenantId?: string, limit = 50): Promise<ReconciliationRecord[]> {
  const { data } = await backendApi.get<ReconciliationRecord[]>('/finance/reconciliation/history', { params: { limit } }); return data;
}

/**
 * POST /finance/reconciliation.
 *
 * `ReconcilePaymentDto.amount` is guarded by `@IsExactMoney`: the body must
 * carry an exact decimal string, so `amount` is text end-to-end and an
 * unrepresentable value throws here rather than reaching the ledger rounded.
 */
export async function reconcilePayment(paymentId: string, invoiceId: string, amount: string): Promise<ReconciliationRecord> {
  const { data } = await backendApi.post<ReconciliationRecord>('/finance/reconciliation', {
    paymentId,
    invoiceId,
    amount: toExactMoneyString(amount, 'Reconciliation amount'),
  });
  return data;
}

// ============================================================================
// FINANCE REPORTS
// ============================================================================

export async function fetchFinanceSummary(_tenantId: string, startDate: string, endDate: string): Promise<FinanceReportData> {
  const { data } = await backendApi.get<FinanceReportData>('/finance/summary', { params: { startDate, endDate } }); return data;
}

export async function fetchPaymentsByMethod(_tenantId: string, startDate: string, endDate: string) {
  const { data } = await backendApi.get<{ payment_method_breakdown?: unknown[] }>(
    '/finance/analytics/payments',
    { params: { from: startDate, to: endDate } },
  );
  return data.payment_method_breakdown ?? [];
}

export async function fetchFeeCollectionByGrade(_tenantId?: string) {
  const { data } = await backendApi.get('/finance/collection/by-grade'); return data;
}

// ============================================================================
// RECONCILIATION PAGE
// ============================================================================

// `currency` on both: findUnmatched/findUnpaid `include` relations without a
// `select`, so every scalar is on the wire. Reconciliation compares a payment
// against an invoice, which is precisely where an unlabelled amount is
// dangerous — matching a UGX receipt to a KES invoice looks arithmetically
// sensible when both read "KSh".
export interface UnmatchedPayment {
  id: string; receipt_number: string; amount: number; payment_date: string;
  payment_method: string; payment_reference: string | null; status: string; student_id: string;
  currency?: string | null;
  students?: { first_name: string; last_name: string; admission_number: string } | null;
}

export interface UnpaidInvoice {
  id: string; invoice_number: string; total_amount: number; amount_paid: number | null;
  balance: number | null; due_date: string; status: string; student_id: string;
  currency?: string | null;
  students?: { first_name: string; last_name: string; admission_number: string } | null;
}

export interface StudentInvoiceForMatch {
  id: string; invoice_number: string; total_amount: number;
  balance: number | null; amount_paid: number | null; due_date: string;
  /** So the match dialog cannot show a UGX receipt against a "KSh" balance. */
  currency?: string | null;
}

export async function fetchUnmatchedPayments(_tenantId?: string): Promise<UnmatchedPayment[]> {
  const { data } = await backendApi.get<UnmatchedPayment[]>('/finance/payments/unmatched'); return data;
}

export async function fetchUnpaidInvoices(_tenantId?: string): Promise<UnpaidInvoice[]> {
  const { data } = await backendApi.get<UnpaidInvoice[]>('/finance/invoices/unpaid'); return data;
}

export async function fetchStudentInvoicesForMatch(studentId: string): Promise<StudentInvoiceForMatch[]> {
  const { data } = await backendApi.get<StudentInvoiceForMatch[]>(`/finance/students/${studentId}/invoices/unpaid`); return data;
}

export async function matchPaymentToInvoice(paymentId: string, invoiceId: string): Promise<void> {
  await backendApi.post('/finance/reconciliation/match', { paymentId, invoiceId });
}
