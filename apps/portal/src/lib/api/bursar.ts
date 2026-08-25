/**
 * Bursar API Service
 *
 * Handles invoices, payments, and financial statistics.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { unwrapPage } from './pagination';
import {
  fetchAllBursarPayments,
  fetchOutstandingBursarAccounts,
  fetchRecentBursarPayments,
  mapBursarInvoiceRow,
  type RawBursarInvoiceRow,
} from './bursar-pages';
import { exactMoneyRatioPercent, normalizeExactMoney } from '@/lib/exact-money';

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
  /** Invoice face value. Backend column is `total_amount`. */
  total_amount: string;
  /** Amount paid to date. Backend column is `amount_paid`; exposed here as
   *  `paid_amount` to match the portal-wide invoice convention. */
  paid_amount: string;
  /** Row's own ISO-4217 unit (`invoices.currency`, `String? @default("KES")`). */
  currency?: string | null;
  status: InvoiceStatus;
  due_date?: string | null;
  created_at: string;
  updated_at: string;
  students?: StudentInfo;
}

/**
 * Raw invoice row as returned by the backend (Prisma `invoices` columns).
 * `total_amount` / `amount_paid` are mapped onto the portal `Invoice` shape at
 * the api-client boundary so the dashboard reads real balances.
 */
export interface Payment {
  id: string;
  tenant_id: string;
  invoice_id?: string | null;
  student_id: string;
  amount: string;
  /** Row's own ISO-4217 unit (`payments.currency`, `String? @default("KES")`).
   *  A NULL is a legacy KES row; it is NOT the tenant's current unit. */
  currency?: string | null;
  payment_method?: string | null;
  reference_number?: string | null;
  status?: string;
  created_at: string;
  students?: StudentInfo;
}

export interface BursarStats {
  /**
   * ISO-4217 unit the money fields below are denominated in, straight from
   * /financial/stats — which narrows its aggregate to ONE currency. `null` when
   * the backend did not say, in which case the caller must fall back to the
   * tenant's configured unit rather than assume KES.
   */
  currency: string | null;
  totalExpected: string;
  totalCollected: string;
  outstanding: string;
  collectionRate: number;
  paidInvoices: number;
  pendingInvoices: number;
  /** Not tracked by /financial/stats; null must render as unavailable, never 0. */
  todayCollections: string | null;
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Fetch bursar dashboard statistics.
 *
 * `_tenantId` is accepted for call-site symmetry with the bursar hooks; tenant
 * scope is derived server-side from the JWT, so it is not sent on the wire.
 */
export async function fetchBursarStats(_tenantId?: string): Promise<BursarStats> {
  // The bursar-authorized /financial/stats returns InvoiceStats {totalInvoiced,
  // totalCollected, totalPending, paidCount, pendingCount, …} — NOT BursarStats.
  // Returning it unmapped left every KPI (totalExpected/outstanding/
  // collectionRate/paidInvoices/…) undefined → the dashboard showed $0 / 0%
  // regardless of real fees. Map the fields (mirrors the getFeeStats sibling).
  const { data } = await backendApi.get<{
    currency?: string | null;
    totalInvoiced?: string;
    totalCollected?: string;
    totalPending?: string;
    paidCount?: number;
    pendingCount?: number;
  }>('/financial/stats');
  const totalExpected = normalizeExactMoney(data.totalInvoiced) ?? '0.00';
  const totalCollected = normalizeExactMoney(data.totalCollected) ?? '0.00';
  return {
    currency: data.currency ?? null,
    totalExpected,
    totalCollected,
    outstanding: normalizeExactMoney(data.totalPending) ?? '0.00',
    collectionRate: exactMoneyRatioPercent(totalCollected, totalExpected) ?? 0,
    paidInvoices: data.paidCount ?? 0,
    pendingInvoices: data.pendingCount ?? 0,
    todayCollections: null,
  };
}

// ============================================================================
// PAYMENTS
// ============================================================================

/**
 * Fetch recent payments. `_tenantId` is accepted for call-site symmetry with the
 * bursar hooks; tenant scope is derived server-side from the JWT.
 */
export async function fetchRecentPayments(_tenantId?: string, limit = 20): Promise<Payment[]> {
  return fetchRecentBursarPayments(limit);
}

/**
 * Fetch all payments with optional filters.
 */
export async function fetchPayments(
  studentId?: string,
  status?: string,
  method?: string
): Promise<Payment[]> {
  return fetchAllBursarPayments({ studentId, status, method });
}

/**
 * Create a payment.
 *
 * `amount` is deliberately re-typed to a string: CreatePaymentDto guards it with
 * @IsExactMoney, which rejects a JSON number outright. The read-side `Payment`
 * still models it as a number, so the request body cannot simply be `Payment`.
 */
export async function createPayment(
  input: Omit<Payment, 'id' | 'tenant_id' | 'created_at' | 'students' | 'amount'> & {
    amount: string;
  }
): Promise<Payment> {
  const { data } = await backendApi.post<Payment>('/finance/payments', input);
  return data;
}

/**
 * Reconcile a payment.
 */
export async function reconcilePayment(paymentId: string, receiptNumber: string): Promise<Payment> {
  const { data } = await backendApi.post<Payment>(`/finance/payments/${paymentId}/reconcile`, {
    receiptNumber,
  });
  return data;
}

// ============================================================================
// INVOICES
// ============================================================================

/**
 * Fetch outstanding accounts (invoices with pending/partial/overdue status).
 *
 * Materializes every matching page before applying the display limit. This
 * prevents a busy `pending` status from starving older overdue/partial rows.
 * `_tenantId` is accepted for symmetry with the bursar hook; tenant scope is
 * derived server-side from the JWT.
 */
export async function fetchOutstandingAccounts(_tenantId?: string, limit = 20): Promise<Invoice[]> {
  return fetchOutstandingBursarAccounts(limit);
}

/**
 * Fetch all invoices with optional filters.
 */
export async function fetchInvoices(studentId?: string, status?: string): Promise<Invoice[]> {
  const page = unwrapPage(
    await backendApi.get<RawBursarInvoiceRow[]>('/finance/invoices', {
      params: { student_id: studentId, status },
    })
  );
  return page.data.map(mapBursarInvoiceRow);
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
  input: Omit<
    Invoice,
    'id' | 'tenant_id' | 'paid_amount' | 'status' | 'created_at' | 'updated_at' | 'students'
  >
): Promise<Invoice> {
  const { data } = await backendApi.post<Invoice>('/finance/invoices', input);
  return data;
}

/**
 * Update an invoice.
 */
export async function updateInvoice(id: string, input: Partial<Invoice>): Promise<Invoice> {
  const { data } = await backendApi.patch<Invoice>(`/finance/invoices/${id}`, input);
  return data;
}

// ============================================================================
// STUDENT FINANCIAL SUMMARY
// ============================================================================

export interface StudentFinancialSummary {
  totalDue: number;
  totalPaid: number;
  balance: string;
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
