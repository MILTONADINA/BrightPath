/**
 * Parent Portal API - Student Data Cards
 *
 * Direct DB replacement helpers for student grades, attendance, fees, and progress.
 */

import { backendApi } from '../backendApi';
import { fetchAllStudentInvoiceRows } from '../financial/student-invoice-pages';
import { fetchStudentFinancialSummarySnapshot } from '../financial/student-summary';
import {
  compareExactMoney,
  subtractExactMoney,
  toExactMoneyString,
} from '@/lib/exact-money';
import {
  isWireCurrency,
  isWireString,
} from '../financial/wire-response-validation';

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
  currency: string | null;
  status: string;
  due_date: string;
}

export interface StudentPayment {
  id: string;
  amount: string;
  currency: string | null;
  payment_method: string;
  transaction_reference: string | null;
  payment_date: string;
  status: string;
}

const STUDENT_INVOICE_STATUSES = new Set([
  'draft',
  'pending',
  'partial',
  'paid',
  'overdue',
  'cancelled',
  'refunded',
]);

export async function fetchStudentInvoices(studentId: string): Promise<StudentInvoice[]> {
  // Backend returns raw `invoices` rows with total_amount / amount_paid / balance
  // (Decimal -> JSON string); the portal reads total_amount / paid_amount. Map at
  // the boundary so Paid/balance render real values, not 0 (R25-02 sibling).
  type RawRow = Omit<
    StudentInvoice,
    'total_amount' | 'paid_amount' | 'balance' | 'currency'
  > & {
    total_amount?: unknown;
    amount_paid?: unknown;
    paid_amount?: unknown;
    balance?: unknown;
    currency?: unknown;
  };
  const rows = await fetchAllStudentInvoiceRows<RawRow>(studentId);
  return rows.map(({ amount_paid, ...inv }) => {
    if (
      !isWireString(inv.id) ||
      !isWireString(inv.invoice_number) ||
      !isWireString(inv.due_date) ||
      typeof inv.status !== 'string' ||
      !STUDENT_INVOICE_STATUSES.has(inv.status) ||
      typeof inv.total_amount !== 'string'
    ) {
      throw new Error('Student invoice money or currency is incomplete or inconsistent');
    }
    const paidValue = amount_paid !== undefined ? amount_paid : inv.paid_amount;
    if (paidValue !== null && typeof paidValue !== 'string') {
      throw new Error('Student invoice money or currency is incomplete or inconsistent');
    }
    if (inv.currency !== null && !isWireCurrency(inv.currency)) {
      throw new Error('Student invoice money or currency is incomplete or inconsistent');
    }

    const total = toExactMoneyString(inv.total_amount, 'invoice total');
    const paid = toExactMoneyString(paidValue ?? '0.00', 'invoice paid amount');
    const derivedBalance = subtractExactMoney(total, paid);
    if (derivedBalance === null || compareExactMoney(paid, total) === 1) {
      throw new Error('Student invoice money or currency is incomplete or inconsistent');
    }

    let balance = derivedBalance;
    if (inv.balance !== null) {
      if (typeof inv.balance !== 'string') {
        throw new Error('Student invoice money or currency is incomplete or inconsistent');
      }
      balance = toExactMoneyString(inv.balance, 'invoice balance');
      if (compareExactMoney(balance, derivedBalance) !== 0) {
        throw new Error('Student invoice money or currency is incomplete or inconsistent');
      }
    }

    return {
      ...inv,
      total_amount: total,
      paid_amount: paid,
      balance,
      currency: inv.currency,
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
  const snapshot = await fetchStudentFinancialSummarySnapshot(studentId);
  return snapshot.payments.map((p) => ({
    id: p.id,
    amount: p.amount,
    currency: p.currency,
    payment_method: p.payment_method,
    transaction_reference: p.payment_reference,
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
