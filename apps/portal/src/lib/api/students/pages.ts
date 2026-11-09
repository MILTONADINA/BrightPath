import { backendApi } from '../backendApi';
import { fetchAllMaterialRows } from '../lms/material-pages';
import { fetchAllStudentAttendanceRows } from '../student-portal/attendance-pages';
import { fetchCompleteAssignments } from '../assignments/pages';
import { fetchAllStudentGradeRows } from '../grades/student-grade-pages';
import { fetchAllStudentInvoiceRows } from '../financial/student-invoice-pages';
import type { StudentPayment } from './dashboard';
import { fetchMailboxRows } from '../communication/mailbox-pages';
import { toExactMoneyString } from '@/lib/exact-money';

function unwrapPageRows<T>(payload: unknown, route: string): T[] {
  if (Array.isArray(payload)) return payload as T[];
  const rows = (payload as { data?: unknown } | null)?.data;
  if (Array.isArray(rows)) return rows as T[];
  throw new Error(`${route} returned neither a list nor a { data, meta } page`);
}

// ============================================================================
// STUDENT GRADES PAGE
// ============================================================================

/**
 * Fetch student ID by profile ID
 */
export async function fetchStudentIdByProfile(
  profileId: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    `/students/by-profile/${profileId}/id`
  );
  return data;
}

/**
 * Fetch terms for student
 */
export async function fetchTermsForStudent(_tenantId?: string): Promise<{ id: string; name: string }[]> {
  const { data } = await backendApi.get<{ data: { id: string; name: string }[] }>('/academic/terms');
  return data.data;
}

/**
 * Shape returned by GET /grades/student/:studentId — raw `grades` rows
 * (grades-reads.service.ts findByStudent does no field mapping), so the field
 * names must match the Prisma model exactly.
 *
 * The letter column is `letter_grade` (`grades.letter_grade String? @db.VarChar(5)`);
 * there is NO `grade` column. This interface used to declare `grade`, so the
 * letter-grade badge on Student Details > Academic Records never rendered — even
 * for grades that did have a letter — and the card showed only marks/max.
 * Siblings `students/dashboard.ts` and `grades/core.ts` already use letter_grade.
 *
 * marks_obtained is `@db.Decimal(6,2)`, which Prisma/JSON serialises to a STRING
 * ("85.50"), not a number.
 */
export interface GradeWithFullDetails {
  id: string;
  marks_obtained: number | string;
  letter_grade?: string | null;
  remarks: string | null;
  created_at: string;
  assessments: {
    id: string;
    name: string;
    type: string;
    max_marks: number;
    due_date: string | null;
    is_published: boolean;
    terms: { id: string; name: string } | null;
  } | null;
  subjects: { id: string; name: string; code: string } | null;
}

/**
 * Fetch student grades with details
 */
export async function fetchStudentGradesWithDetails(
  studentId: string,
  termId?: string
): Promise<GradeWithFullDetails[]> {
  // Canonical route: GET /grades/student/:studentId returns the enriched
  // shape (subjects + assessments{terms}) the Academics tab renders.
  return fetchAllStudentGradeRows<GradeWithFullDetails>(studentId, { termId });
}

// ============================================================================
// STUDENT FEES PAGE
// ============================================================================

export interface StudentInvoice {
  id: string;
  invoice_number: string;
  /** ISO-4217 unit of this row's amounts (`invoices.currency`). */
  currency?: string | null;
  total_amount: string;
  paid_amount: string;
  status: string;
  due_date: string;
  created_at: string;
  description?: string;
  terms?: { name: string } | null;
  academic_years?: { name: string } | null;
  invoice_items?: {
    id?: string;
    description: string;
    amount: string;
  }[];
  payments?: StudentPayment[];
}

/**
 * Fetch student invoices
 */
export async function fetchStudentInvoices(
  studentId: string,
  _tenantId?: string
): Promise<StudentInvoice[]> {
  // Backend returns the raw invoices row: the paid column is `amount_paid`
  // (Prisma Decimal → JSON string), NOT `paid_amount`. Map to the portal-wide
  // `paid_amount` convention + coerce Decimals to numbers, or the fee view
  // reads undefined → shows KES 0 paid + full balance on already-paid invoices.
  type RawRow = Omit<StudentInvoice, 'paid_amount' | 'total_amount'> & {
    amount_paid?: string | null;
    total_amount?: string | null;
  };
  const rows = await fetchAllStudentInvoiceRows<RawRow>(studentId);
  return rows.map(({ amount_paid, ...row }) => ({
    ...row,
    total_amount: toExactMoneyString(row.total_amount ?? '0', 'invoice total'),
    paid_amount: toExactMoneyString(amount_paid ?? '0', 'invoice paid amount'),
  }));
}

/**
 * Fetch payments for invoices
 */
export async function fetchPaymentsForInvoices(
  invoiceIds: string[],
  _tenantId?: string
): Promise<StudentPayment[]> {
  const { data } = await backendApi.get<StudentPayment[]>('/finance/payments/by-invoices', {
    params: { invoiceIds: invoiceIds.join(',') },
  });
  return data;
}

// ============================================================================
// REMAINING STUDENT PAGES - BATCH API
// ============================================================================

/**
 * Fetch student attendance records with date range
 */
export async function fetchStudentAttendanceRecords(
  studentId: string,
  _tenantId: string,
  fromDate: string,
  toDate: string
) {
  return fetchAllStudentAttendanceRows(studentId, fromDate, toDate);
}

/**
 * Fetch student timetable by class
 */
export async function fetchStudentTimetableByClass(classId: string) {
  const { data } = await backendApi.get(`/timetables/class/${classId}/schedule`);
  return data;
}

/**
 * Fetch student announcements with filters
 */
export async function fetchStudentAnnouncementsWithFilters(
  _tenantId?: string,
  options?: { classId?: string; limit?: number }
) {
  const { data } = await backendApi.get('/communication/announcements', {
    params: { classId: options?.classId, limit: options?.limit },
  });
  return unwrapPageRows(data, 'GET /communication/announcements');
}

/**
 * Fetch student assignments with status
 */
export async function fetchStudentAssignmentsWithStatus(studentId: string, classId: string) {
  // Realigned to the canonical assignments list endpoint (GET /assignments)
  // which supports a classId filter; studentId is passed for forward-compat.
  void studentId; // caller identity is derived from the JWT on the backend.
  return fetchCompleteAssignments({ classId });
}

/**
 * Fetch assignment detail
 */
export async function fetchAssignmentDetail(assignmentId: string) {
  const { data } = await backendApi.get(`/assignments/${assignmentId}`);
  return data;
}

/**
 * Fetch library books for student
 */
export async function fetchLibraryBooksForStudent(_tenantId?: string, search?: string) {
  const { data } = await backendApi.get('/library/books', {
    params: { available: true, search },
  });
  return data;
}

/**
 * Fetch student book loans detailed
 */
export async function fetchStudentBookLoansDetailed(studentId: string) {
  // Realigned to the canonical borrowings list endpoint (GET /library/borrowings)
  // filtered by borrowerId; response includes joined library_books details.
  const { data } = await backendApi.get('/library/borrowings', {
    params: { borrowerId: studentId },
  });
  return data;
}

/**
 * Fetch student learning materials
 */
export async function fetchStudentLearningMaterials(classId: string) {
  return fetchAllMaterialRows<unknown>('/lms/materials/detailed', { classId }, 'Class materials');
}

// ============================================================================
// STUDENT COMMUNICATIONS/ANNOUNCEMENTS PAGE
// ============================================================================

/**
 * Fetch school announcements
 */
export async function fetchStudentSchoolAnnouncements(_tenantId?: string, limit = 50) {
  const { data } = await backendApi.get('/communication/announcements', {
    params: { type: 'announcement', limit },
  });
  return unwrapPageRows(data, 'GET /communication/announcements');
}

export interface StudentMessage {
  id: string;
  subject: string;
  body: string;
  created_at: string;
  read_at?: string;
  sender?: { full_name: string } | null;
}

/**
 * Fetch inbox messages for a recipient.
 *
 * The backend exposes no dedicated inbox route (an "inbox" suffix would be
 * captured as the :id param) — it returns every message where the user is OR
 * recipient from GET /communication/messages and the inbox split is done
 * client-side. We fetch once and keep the messages addressed to this profile.
 */
export async function fetchStudentMessages(
  _profileId: string,
  _tenantId?: string,
  limit = 50
): Promise<StudentMessage[]> {
  // The server owns the mailbox split and returns authoritative page metadata.
  // Exhaust the inbox pages (under mailbox-pages' explicit safety ceiling)
  // instead of filtering one capped page and calling the residue complete.
  return fetchMailboxRows<StudentMessage>('inbox', limit);
}
