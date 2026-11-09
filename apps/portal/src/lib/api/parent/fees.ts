/**
 * Parent Portal API - Child Fees, Invoices & Payments
 *
 * Handles fee details, invoices, payments, receipts, and report cards.
 */

import { backendApi } from '../backendApi';
import { fetchAllStudentAttendanceRows } from '../student-portal/attendance-pages';
import { fetchAllStudentInvoiceRows } from '../financial/student-invoice-pages';
import { fetchAllRows } from '../pagination';
import { toExactMoneyString } from '@/lib/exact-money';

// ============================================================================
// CHILD FEES PAGE
// ============================================================================

export interface ChildFeeWithType {
  id: string;
  amount: string;
  amount_paid: string;
  balance: string;
  currency: string;
  due_date: string | null;
  status: string;
  description: string | null;
  fee_types?: { name: string; category: string } | null;
}

/**
 * Fetch fees for child
 */
export async function fetchChildFeesDetails(
  studentId: string,
  _tenantId?: string
): Promise<ChildFeeWithType[]> {
  return fetchAllRows<ChildFeeWithType>((after) =>
    backendApi.get<ChildFeeWithType[]>(
      `/finance/students/${studentId}/fees/detailed`,
      { params: { limit: 100, ...(after ? { after } : {}) } },
    ),
  { resource: 'Detailed child fee history' });
}

export interface ChildInvoice {
  id: string;
  invoice_number: string;
  total_amount: string;
  paid_amount: string;
  status: string;
  due_date: string | null;
  created_at: string;
  description: string | null;
  academic_years?: { name: string } | null;
  terms?: { name: string } | null;
}

/**
 * Fetch invoices for a child
 */
export async function fetchChildInvoices(
  studentId: string,
  _tenantId?: string
): Promise<ChildInvoice[]> {
  // The backend returns raw `invoices` rows whose money columns are
  // total_amount / amount_paid (Decimal -> JSON string); the portal reads
  // total_amount / paid_amount. Map at the boundary so Paid/balance render the
  // real values instead of 0 (R25-02 sibling).
  type RawRow = Omit<ChildInvoice, 'total_amount' | 'paid_amount'> & {
    total_amount?: string | null;
    amount_paid?: string | null;
    paid_amount?: string | null;
  };
  const rows = await fetchAllStudentInvoiceRows<RawRow>(studentId);
  return rows.map(({ amount_paid, ...inv }) => ({
    ...inv,
    total_amount: toExactMoneyString(inv.total_amount ?? '0', 'invoice total'),
    paid_amount: toExactMoneyString(
      amount_paid ?? inv.paid_amount ?? '0',
      'invoice paid amount',
    ),
  }));
}

export interface ChildPayment {
  id: string;
  amount: string;
  payment_method: string | null;
  payment_reference: string | null;
  status: string;
  paid_at: string | null;
  created_at: string;
  invoices?: { invoice_number: string; description: string | null } | null;
}

/**
 * Fetch payments for a child (based on invoice IDs)
 */
export async function fetchChildPayments(
  _tenantId: string,
  invoiceIds: string[]
): Promise<ChildPayment[]> {
  if (invoiceIds.length === 0) return [];
  const { data } = await backendApi.get<ChildPayment[]>('/finance/payments/by-invoices', {
    params: { invoiceIds: invoiceIds.join(',') },
  });
  return data;
}

// ============================================================================
// PARENT HOME PAGE - Term Query
// ============================================================================

export interface CurrentTerm {
  id: string;
  name: string;
}

/**
 * Fetch current term
 */
export async function fetchCurrentTerm(_tenantId?: string): Promise<CurrentTerm | null> {
  const { data } = await backendApi.get<{ data: Array<CurrentTerm & { is_current?: boolean }> }>(
    '/academic/terms',
  );
  return data.data.find((term) => term.is_current === true) ?? null;
}

// ============================================================================
// CHILD ASSIGNMENTS PAGE
// ============================================================================

export interface LinkedChildWithProfile {
  id: string;
  full_name: string;
  admission_number?: string;
}

/**
 * Fetch parent's linked children (active status) for assignments page
 */
export async function fetchParentLinkedChildrenActive(
  parentId: string
): Promise<LinkedChildWithProfile[]> {
  const { data } = await backendApi.get<LinkedChildWithProfile[]>(
    `/parents/${parentId}/children/active`
  );
  return data;
}

// ============================================================================
// CHILD ATTENDANCE PAGE
// ============================================================================

export interface AttendanceRecordForMonth {
  id: string;
  date: string;
  status: string;
  check_in_time?: string;
  check_out_time?: string;
  notes?: string;
  recorded_by?: { full_name?: string };
}

/**
 * Fetch attendance records for a child for a specific month
 */
export async function fetchChildAttendanceForMonth(
  studentId: string,
  _tenantId: string,
  monthStart: string,
  monthEnd: string
): Promise<AttendanceRecordForMonth[]> {
  return fetchAllStudentAttendanceRows<AttendanceRecordForMonth>(studentId, monthStart, monthEnd);
}

// ============================================================================
// PARENT FEES PAGE - Payment Receipts
// ============================================================================

export interface PaymentReceiptInfo {
  id: string;
  receipts?: { receipt_number: string; issued_at: string } | null;
}

/**
 * Fetch payment receipts for an invoice
 */
export async function fetchPaymentReceipts(invoiceId: string): Promise<PaymentReceiptInfo[]> {
  const { data } = await backendApi.get<PaymentReceiptInfo[]>(
    `/finance/invoices/${invoiceId}/receipts`
  );
  return data;
}

// ============================================================================
// PARENT GRADES PAGE - Report Card
// ============================================================================

/**
 * Generate report card via backend
 */
export async function generateReportCard(studentId: string, termId: string): Promise<string> {
  const { data } = await backendApi.post<{ url: string }>('/reports/report-card', {
    studentId,
    termId,
  });
  return data.url;
}
