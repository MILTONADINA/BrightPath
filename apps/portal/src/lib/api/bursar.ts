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
  /** Invoice face value. Backend column is `total_amount`. */
  total_amount: number;
  /** Amount paid to date. Backend column is `amount_paid`; exposed here as
   *  `paid_amount` to match the portal-wide invoice convention. */
  paid_amount: number;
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
interface RawInvoiceRow {
  id: string;
  tenant_id: string;
  student_id: string;
  total_amount?: number | string | null;
  amount_paid?: number | string | null;
  status: InvoiceStatus;
  due_date?: string | null;
  created_at: string;
  updated_at: string;
  students?: StudentInfo;
}

/** Normalise a raw backend invoice row onto the portal `Invoice` shape. */
function mapInvoiceRow(row: RawInvoiceRow): Invoice {
  return {
    ...row,
    total_amount: Number(row.total_amount ?? 0),
    paid_amount: Number(row.amount_paid ?? 0),
  };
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
 *
 * `_tenantId` is accepted for call-site symmetry with the bursar hooks; tenant
 * scope is derived server-side from the JWT, so it is not sent on the wire.
 */
export async function fetchBursarStats(_tenantId?: string): Promise<BursarStats> {
  // R48 (contract drift): /finance/stats returns InvoiceStats {totalInvoiced,
  // totalCollected, totalPending, paidCount, pendingCount, …} — NOT BursarStats.
  // Returning it unmapped left every KPI (totalExpected/outstanding/
  // collectionRate/paidInvoices/…) undefined → the dashboard showed $0 / 0%
  // regardless of real fees. Map the fields (mirrors the getFeeStats sibling).
  const { data } = await backendApi.get<{
    totalInvoiced?: number;
    totalCollected?: number;
    totalPending?: number;
    paidCount?: number;
    pendingCount?: number;
  }>('/finance/stats');
  const totalExpected = data.totalInvoiced ?? 0;
  const totalCollected = data.totalCollected ?? 0;
  return {
    totalExpected,
    totalCollected,
    outstanding: data.totalPending ?? 0,
    collectionRate:
      totalExpected > 0 ? (totalCollected / totalExpected) * 100 : 0,
    paidInvoices: data.paidCount ?? 0,
    pendingInvoices: data.pendingCount ?? 0,
    todayCollections: 0, // backend does not compute a per-day figure
  };
}

// ============================================================================
// PAYMENTS
// ============================================================================

/**
 * Fetch recent payments. `_tenantId` is accepted for call-site symmetry with the
 * bursar hooks; tenant scope is derived server-side from the JWT.
 */
export async function fetchRecentPayments(
  _tenantId?: string,
  limit = 20,
): Promise<Payment[]> {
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
 *
 * Uses the dedicated backend endpoint `GET /finance/invoices/unpaid`, which
 * filters `status IN ('pending','partial','overdue')` and joins the student.
 * The previous `GET /finance/invoices?status=pending,partial,overdue` path did
 * an exact-match on the literal comma-string and always returned [] (R24-01).
 * The unpaid endpoint takes no query params; `limit` is accepted for call-site
 * compatibility and applied client-side (the backend already caps at 100 rows).
 * `_tenantId` is accepted for symmetry with the bursar hook; tenant scope is
 * derived server-side from the JWT.
 */
export async function fetchOutstandingAccounts(
  _tenantId?: string,
  limit = 20,
): Promise<Invoice[]> {
  const { data } = await backendApi.get<RawInvoiceRow[]>(
    '/finance/invoices/unpaid',
  );
  const rows = Array.isArray(data) ? data : [];
  return rows.slice(0, limit).map(mapInvoiceRow);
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
