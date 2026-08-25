/**
 * Parent Portal API - Student Data Cards
 *
 * Direct DB replacement helpers for student grades, attendance, fees, and progress.
 */

import { backendApi } from '../backendApi';
import { fetchAllStudentInvoiceRows } from '../financial/student-invoice-pages';
import { subtractExactMoney, toExactMoneyString } from '@/lib/exact-money';

// ============================================================================
// STUDENT GRADES CARD (direct DB replacement helpers)
// ============================================================================

export interface StudentGradeSnapshot {
  name: string;
  score: number;
  grade: string;
  trend?: string;
}

export interface StudentGradesCardData {
  subjects: StudentGradeSnapshot[];
  overallAverage: number;
}

export async function fetchStudentGradesCard(studentId: string): Promise<StudentGradesCardData> {
  const { data } = await backendApi.get<StudentGradesCardData>(`/grades/student/${studentId}/card`);
  return data;
}

// ============================================================================
// STUDENT ATTENDANCE OVERVIEW (direct DB replacement)
// ============================================================================

export interface StudentAttendanceStats {
  present: number;
  absent: number;
  late: number;
  total: number;
  rate: number;
}

export async function fetchStudentAttendanceStats(studentId: string): Promise<StudentAttendanceStats> {
  const { data } = await backendApi.get<StudentAttendanceStats>(`/attendance/stats/student/${studentId}`);
  return data;
}

// ============================================================================
// FEE STATUS (direct DB replacement)
// ============================================================================

export interface StudentInvoice {
  id: string;
  invoice_number: string;
  total_amount: string;
  paid_amount: string;
  balance: string;
  status: string;
  due_date: string;
}

export interface StudentPayment {
  id: string;
  amount: string;
  payment_method: string;
  transaction_reference: string | null;
  payment_date: string;
  status: string;
}

export async function fetchStudentInvoices(studentId: string): Promise<StudentInvoice[]> {
  // Backend returns raw `invoices` rows with total_amount / amount_paid / balance
  // (Decimal -> JSON string); the portal reads total_amount / paid_amount. Map at
  // the boundary so Paid/balance render real values, not 0 (R25-02 sibling).
  type RawRow = Omit<StudentInvoice, 'total_amount' | 'paid_amount' | 'balance'> & {
    total_amount?: string | null;
    amount_paid?: string | null;
    paid_amount?: string | null;
    balance?: string | null;
  };
  const rows = await fetchAllStudentInvoiceRows<RawRow>(studentId);
  return rows.map(({ amount_paid, ...inv }) => {
    const total = toExactMoneyString(inv.total_amount ?? '0', 'invoice total');
    const paid = toExactMoneyString(
      amount_paid ?? inv.paid_amount ?? '0',
      'invoice paid amount',
    );
    return {
      ...inv,
      total_amount: total,
      paid_amount: paid,
      balance:
        inv.balance != null
          ? toExactMoneyString(inv.balance, 'invoice balance')
          : subtractExactMoney(total, paid) ?? '0.00',
    };
  });
}

/**
 * Fetch an invoice PDF for a student and trigger a browser download.
 *
 * Backend: GET /finance/students/:studentId/invoices/:invoiceId/pdf
 * (ParentChildGuard + PARENT/STUDENT roles) -> { url } (a base64
 * `data:application/pdf;...` url) or null when the invoice is missing/not owned
 * by the student. Returns the data-url so callers can trigger the download.
 */
export async function fetchStudentInvoicePdf(
  studentId: string,
  invoiceId: string
): Promise<string | null> {
  const { data } = await backendApi.get<{ url?: string } | null>(
    `/finance/students/${studentId}/invoices/${invoiceId}/pdf`
  );
  return data?.url ?? null;
}

export async function fetchStudentPayments(studentId: string): Promise<StudentPayment[]> {
  // R63: there is NO GET /finance/students/:id/payments backend route (404). The
  // parent/student-accessible source of truth is GET /finance/students/:id/summary
  // (@Roles ADMIN,FINANCE,STUDENT,PARENT + ParentChildGuard), which already returns
  // { invoices, payments, summary }. Derive the payment list from it so the parent
  // "Recent Payments" card shows real data. Map the boundary: the payments row has
  // payment_reference / receipt_number (NOT transaction_reference), so coalesce to
  // populate the field the UI reads instead of rendering a permanent "N/A".
  const { data } = await backendApi.get<{
    payments?: Array<
      Omit<StudentPayment, 'transaction_reference'> & {
        transaction_reference?: string | null;
        payment_reference?: string | null;
        receipt_number?: string | null;
      }
    >;
  }>(`/finance/students/${studentId}/summary`);
  return (data?.payments || []).map((p) => ({
    id: p.id,
    amount: toExactMoneyString(p.amount, 'payment amount'),
    payment_method: p.payment_method,
    transaction_reference:
      p.transaction_reference ?? p.payment_reference ?? p.receipt_number ?? null,
    payment_date: p.payment_date,
    status: p.status,
  }));
}

// ============================================================================
// STUDENT PROGRESS (direct DB replacement)
// ============================================================================

export interface TermInfo {
  id: string;
  name: string;
}

export interface SubjectPerformance {
  subject: string;
  term1: number | null;
  term2: number | null;
  term3: number | null;
  average: number;
  grade: string;
  position: number;
}

export async function fetchStudentSubjectPerformance(studentId: string): Promise<SubjectPerformance[]> {
  const { data } = await backendApi.get<SubjectPerformance[]>(`/grades/student/${studentId}/subject-performance`);
  return data;
}
