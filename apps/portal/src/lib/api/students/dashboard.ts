import { backendApi } from '../backendApi';
import { fetchAllStudentAttendanceRows } from '../student-portal/attendance-pages';
import { fetchAllStudentGradeRows, fetchStudentGradePage } from '../grades/student-grade-pages';
import { fetchAllRows } from '../pagination';
import type { StudentFeeSummary } from './dashboard.types';
import { fetchStudentFinancialSummarySnapshot } from '../financial/student-summary';

export type {
  StudentFeeSummary,
  StudentFeeSummaryCurrencyTotal,
} from './dashboard.types';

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
  amount: string;
  currency: string;
  due_date?: string;
  status?: string;
  description?: string;
  fee_types?: { name: string };
}

export interface StudentPayment {
  id: string;
  amount: string;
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
  return fetchAllRows<StudentFee>((after) =>
    backendApi.get<StudentFee[]>(`/finance/students/${studentId}/fees`, {
      params: { limit: 100, ...(after ? { after } : {}) },
    }),
  { resource: 'Student fee history' });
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
  const snapshot = await fetchStudentFinancialSummarySnapshot(studentId);
  return snapshot.payments.map((p) => ({
    ...p,
    reference_number: p.payment_reference ?? undefined,
  }));
}

/**
 * Fetch student fee summary
 */
export async function fetchStudentFeeSummary(
  studentId: string,
): Promise<StudentFeeSummary> {
  return fetchStudentFinancialSummarySnapshot(studentId);
}

/**
 * Fetch student attendance records
 */
export async function fetchStudentAttendance(
  studentId: string,
  fromDate?: string,
  toDate?: string
): Promise<AttendanceRecord[]> {
  return fetchAllStudentAttendanceRows<AttendanceRecord>(studentId, fromDate, toDate);
}

/**
 * Fetch student attendance summary
 */
export async function fetchStudentAttendanceSummary(studentId: string) {
  const { data } = await backendApi.get(`/attendance/stats/student/${studentId}`);
  return data;
}

/**
 * Fetch one page of learning materials for a student's class.
 *
 * Served by CourseMaterialsController.byClass (GET /academic/materials?classId=…),
 * which filters course_materials by class_id and tenant-scopes via req.user.tenant_id.
 * The page envelope is returned intact so callers can see meta.hasMore and
 * follow meta.nextCursor; the list is never presented as complete from one page.
 */
export interface StudentMaterialsPage {
  data: LearningMaterial[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}

export async function fetchStudentMaterials(classId: string): Promise<StudentMaterialsPage> {
  const { data } = await backendApi.get<StudentMaterialsPage>('/academic/materials', {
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
  return fetchAllRows<StudentAnnouncement>(
    (after) =>
      backendApi.get<StudentAnnouncement[]>('/communication/announcements', {
        params: {
          target_audience: 'students',
          classId,
          limit: 100,
          ...(after ? { after } : {}),
        },
      }),
    { maxRows: 10_000, resource: 'Student announcements' }
  );
}

/**
 * Fetch student timetable slots
 */
export async function fetchStudentTimetableSlots(classId: string) {
  const { data } = await backendApi.get(`/classes/${classId}/timetable`);
  return data;
}
