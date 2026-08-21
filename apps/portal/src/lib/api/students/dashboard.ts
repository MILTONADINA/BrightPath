import { backendApi } from '../backendApi';
import { fetchAllStudentGradeRows, fetchStudentGradePage } from '../grades/student-grade-pages';

// ============================================================================
// STUDENT DASHBOARD API
// ============================================================================

export interface StudentProfile {
  id: string;
  admission_number: string;
  student_enrollments?: Array<{
    id: string;
    class_section_id: string;
    class_sections?: {
      id: string;
      name: string;
      grade_levels?: { name: string };
    };
  }>;
}

export interface StudentGrade {
  id: string;
  marks_obtained?: number;
  letter_grade?: string;
  subjects?: { id: string; name: string; code?: string };
  assessments?: { id: string; name: string; max_marks?: number; due_date?: string };
}

export interface StudentFee {
  id: string;
  amount: number;
  due_date?: string;
  status?: string;
  description?: string;
  fee_types?: { name: string };
}

export interface StudentPayment {
  id: string;
  amount: number;
  /** ISO-4217 unit of this payment row's amount. */
  currency?: string | null;
  payment_date?: string;
  payment_method?: string;
  reference_number?: string;
  status?: string;
  paid_at?: string;
  created_at?: string;
  invoices?: { invoice_number: string; description?: string } | null;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  status: string;
  check_in_time?: string;
  check_out_time?: string;
  notes?: string;
}

export interface LearningMaterial {
  id: string;
  title: string;
  description?: string;
  file_url?: string;
  file_type?: string;
  subject_id?: string;
  subjects?: { name: string };
  created_at?: string;
}

export interface LibraryBook {
  id: string;
  title: string;
  author?: string;
  isbn?: string;
  category?: string;
  available_copies?: number;
  total_copies?: number;
}

export interface BookLoan {
  id: string;
  book_id: string;
  borrowed_date?: string;
  due_date?: string;
  returned_date?: string;
  status?: string;
  books?: LibraryBook;
}

export interface StudentAnnouncement {
  id: string;
  subject?: string;
  content?: string;
  priority?: string;
  created_at?: string;
  sender_id?: string;
}

/**
 * Fetch student profile by profile ID
 */
export async function fetchStudentProfile(profileId: string): Promise<StudentProfile | null> {
  const { data } = await backendApi.get<StudentProfile | null>(`/students/by-profile/${profileId}`);
  return data;
}

/**
 * Fetch student courses count
 */
export async function fetchStudentCoursesCount(studentId: string, _tenantId?: string): Promise<number> {
  // R62-05: backend route is `:id/courses-count` (hyphen); `/courses/count` 404'd.
  const { data } = await backendApi.get<{ count: number }>(`/students/${studentId}/courses-count`);
  return data.count;
}

/**
 * Fetch student recent grades
 */
export async function fetchStudentRecentGrades(studentId: string, limit = 5): Promise<StudentGrade[]> {
  return fetchStudentGradePage<StudentGrade>(studentId, limit);
}

/**
 * Fetch all student grades
 */
export async function fetchStudentAllGrades(studentId: string): Promise<StudentGrade[]> {
  return fetchAllStudentGradeRows<StudentGrade>(studentId);
}

/**
 * Fetch student grade subjects
 */
export async function fetchStudentGradeSubjects(classId: string) {
  const { data } = await backendApi.get(`/classes/${classId}/subjects`);
  return data;
}

/**
 * Fetch student fees
 */
export async function fetchStudentFees(studentId: string): Promise<StudentFee[]> {
  const { data } = await backendApi.get<StudentFee[]>(`/finance/students/${studentId}/fees`);
  return data;
}

/**
 * Fetch student payments
 *
 * R63: there is NO GET /finance/students/:id/payments backend route (404). Derive
 * the list from the student/parent-accessible GET /finance/students/:id/summary
 * (@Roles ADMIN,FINANCE,STUDENT,PARENT + ParentChildGuard), which already returns
 * { invoices, payments, summary }. Coalesce the reference field at the boundary —
 * the payments row carries payment_reference / receipt_number, not reference_number.
 */
export async function fetchStudentPayments(studentId: string): Promise<StudentPayment[]> {
  const { data } = await backendApi.get<{
    payments?: Array<
      StudentPayment & {
        payment_reference?: string | null;
        receipt_number?: string | null;
      }
    >;
  }>(`/finance/students/${studentId}/summary`);
  return (data?.payments || []).map((p) => ({
    ...p,
    reference_number: p.reference_number ?? p.payment_reference ?? p.receipt_number ?? undefined,
  }));
}

/**
 * The shape GET /finance/students/:studentId/summary actually returns
 * (backend/src/finance/finance-student-finance.controller.ts) — the outstanding
 * figure is `summary.balance`, NOT a top-level `totalOutstanding`. Typed
 * explicitly because the untyped `data` let the student home read a field that
 * has never existed and report "None / All clear" over a real debt.
 */
export interface StudentFeeSummaryCurrencyTotal {
  currency: string;
  totalInvoiced: number;
  totalPaid: number;
  totalOutstanding: number;
}

export interface StudentFeeSummary {
  invoices: unknown[];
  payments: unknown[];
  summary: {
    totalInvoiced: number;
    totalPaid: number;
    balance: number;
    /**
     * Distinct ISO codes behind the three sums above. The server aggregates
     * over EVERY owing invoice and `invoices.currency` is per row, so no single
     * denomination describes the totals — one code means the whole ledger is in
     * it, more than one means the sums are cross-currency and must be rendered
     * as "Mixed currencies" rather than stamped with a default. Absent when
     * talking to an older backend: that is "unavailable", not KES.
     */
    currencies?: string[];
    byCurrency?: StudentFeeSummaryCurrencyTotal[];
  };
}

/**
 * Fetch student fee summary
 */
export async function fetchStudentFeeSummary(
  studentId: string,
): Promise<StudentFeeSummary> {
  const { data } = await backendApi.get<StudentFeeSummary>(
    `/finance/students/${studentId}/summary`,
  );
  return data;
}

/**
 * Fetch student attendance records
 */
export async function fetchStudentAttendance(
  studentId: string,
  fromDate?: string,
  toDate?: string
): Promise<AttendanceRecord[]> {
  const { data } = await backendApi.get<AttendanceRecord[]>(`/attendance/student/${studentId}/records`, {
    params: { fromDate, toDate },
  });
  return data;
}

/**
 * Fetch student attendance summary
 */
export async function fetchStudentAttendanceSummary(studentId: string) {
  const { data } = await backendApi.get(`/attendance/stats/student/${studentId}`);
  return data;
}

/**
 * Fetch learning materials for student's class.
 *
 * Served by CourseMaterialsController.byClass (GET /academic/materials?classId=…),
 * which filters course_materials by class_id and tenant-scopes via req.user.tenant_id.
 */
export async function fetchStudentMaterials(classId: string): Promise<LearningMaterial[]> {
  const { data } = await backendApi.get<LearningMaterial[]>('/academic/materials', {
    params: { classId },
  });
  return data;
}

/**
 * Fetch library books
 */
export async function fetchLibraryBooks(_tenantId?: string, search?: string): Promise<LibraryBook[]> {
  const { data } = await backendApi.get<LibraryBook[]>('/library/books', {
    params: { search },
  });
  return data;
}

/**
 * Fetch student book loans
 */
export async function fetchStudentBookLoans(studentId: string): Promise<BookLoan[]> {
  const { data } = await backendApi.get<BookLoan[]>('/library/borrowings', {
    params: { borrowerId: studentId },
  });
  return data;
}

/**
 * Fetch student announcements
 */
export async function fetchStudentAnnouncements(
  _tenantId?: string,
  classId?: string
): Promise<StudentAnnouncement[]> {
  const { data } = await backendApi.get<StudentAnnouncement[]>('/communication/announcements', {
    params: { target_audience: 'students', classId },
  });
  return data;
}

/**
 * Fetch student timetable slots
 */
export async function fetchStudentTimetableSlots(classId: string) {
  const { data } = await backendApi.get(`/classes/${classId}/timetable`);
  return data;
}
