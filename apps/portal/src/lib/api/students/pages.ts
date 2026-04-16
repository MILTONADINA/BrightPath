import { backendApi } from '../backendApi';
import { prodConsole } from '@/lib/production-logger';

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
export async function fetchTermsForStudent(_tenantId?: string) {
  const { data } = await backendApi.get('/academic/terms');
  return data;
}

export interface GradeWithFullDetails {
  id: string;
  marks_obtained: number;
  grade: string;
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
  const { data } = await backendApi.get<GradeWithFullDetails[]>(
    `/grades/student/${studentId}/detailed`,
    { params: { termId } }
  );
  return data;
}

// ============================================================================
// STUDENT FEES PAGE
// ============================================================================

export interface StudentInvoice {
  id: string;
  invoice_number: string;
  total_amount: number;
  paid_amount: number;
  status: string;
  due_date: string;
  created_at: string;
  description?: string;
  terms?: { name: string } | null;
  academic_years?: { name: string } | null;
  invoice_items?: {
    id?: string;
    description: string;
    amount: number;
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
  const { data } = await backendApi.get<StudentInvoice[]>(
    `/finance/students/${studentId}/invoices`
  );
  return data;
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
  const { data } = await backendApi.get(`/attendance/student/${studentId}/records`, {
    params: { fromDate, toDate },
  });
  return data;
}

/**
 * Fetch student timetable by class
 */
export async function fetchStudentTimetableByClass(classId: string) {
  const { data } = await backendApi.get(`/timetable/class/${classId}`);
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
  return data;
}

/**
 * Fetch student assignments with status
 */
export async function fetchStudentAssignmentsWithStatus(studentId: string, classId: string) {
  const { data } = await backendApi.get(`/assignments/class/${classId}`, {
    params: { studentId },
  });
  return data;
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
  const { data } = await backendApi.get(`/library/borrowings/student/${studentId}`);
  return data;
}

/**
 * Fetch student learning materials
 */
export async function fetchStudentLearningMaterials(classId: string) {
  const { data } = await backendApi.get('/academic/materials', {
    params: { classId },
  });
  return data;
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
  return data;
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
 * Fetch messages for a recipient
 */
export async function fetchStudentMessages(
  profileId: string,
  _tenantId?: string,
  limit = 50
): Promise<StudentMessage[]> {
  const { data } = await backendApi.get<StudentMessage[]>('/communication/messages/inbox', {
    params: { recipientId: profileId, limit },
  });
  return data;
}

// ============================================================================
// STUDENT LIBRARY PAGE
// ============================================================================

/**
 * Fetch student ID by user ID for library
 */
export async function fetchStudentIdByUserIdForLibrary(
  userId: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(`/students/by-profile/${userId}/id`);
  return data;
}

/**
 * Fetch borrowed books with details
 */
export async function fetchBorrowedBooksWithDetails(studentId: string, _tenantId?: string) {
  const { data } = await backendApi.get(`/library/borrowings/student/${studentId}/detailed`);
  return data;
}

// ============================================================================
// STUDENT MATERIALS PAGE
// ============================================================================

/**
 * Fetch student with enrollments for materials page
 */
export async function fetchStudentWithEnrollmentsForMaterials(profileId: string) {
  const { data } = await backendApi.get(`/students/profile/${profileId}/enrollments`);
  return data;
}

/**
 * Fetch enrolled subjects from timetable
 */
export async function fetchEnrolledSubjectsFromTimetable(classIds: string[]) {
  if (classIds.length === 0) return [];
  const { data } = await backendApi.get('/academic/subjects/by-classes', {
    params: { classIds: classIds.join(',') },
  });
  return data;
}

/**
 * Fetch course materials for student
 */
export async function fetchCourseMaterialsForStudent(courseIds: string[], _tenantId?: string) {
  const { data } = await backendApi.get('/academic/materials/by-courses', {
    params: { courseIds: courseIds.join(',') },
  });
  return data;
}

// ============================================================================
// STUDENT ACTIVITY LOG
// ============================================================================

/**
 * Fetch student activity log (aggregated from multiple sources)
 * Backend-first: Uses /students/:id/activities endpoint
 */
export async function fetchStudentActivities(studentId: string): Promise<ActivityItem[]> {
  try {
    const { data } = await backendApi.get<ActivityItem[]>(`/students/${studentId}/activities`);
    return data;
  } catch (error) {
    prodConsole.error("Error in fetchStudentActivities:", error);
    return [];
  }
}

// ============================================
// Legacy Adapter Functions (Parents)
// ============================================

export interface ParentInfo {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
  [key: string]: unknown;
}

/**
 * Backend-first: Get parents for a class
 */
export async function fetchClassParents(classId: string): Promise<ParentInfo[]> {
  if (!classId) return [];
  const { data } = await backendApi.get<ParentInfo[]>(`/classes/${classId}/parents`);
  return data;
}

/**
 * Backend-first: Get all parents for a school
 */
export async function fetchAllParents(schoolId: string): Promise<ParentInfo[]> {
  if (!schoolId) return [];
  const { data } = await backendApi.get<ParentInfo[]>(`/organization/schools/${schoolId}/parents`);
  return data;
}

// ============================================================================
// Transcript
// ============================================================================

export async function fetchStudentTranscriptInfo(studentId: string): Promise<{
  name: string;
  admissionNumber: string;
  class: string;
  stream: string;
} | null> {
  try {
    const { data } = await backendApi.get(`/students/${studentId}/transcript-info`);
    return data;
  } catch {
    return null;
  }
}

export async function fetchStudentTranscriptHistory(studentId: string): Promise<unknown[]> {
  const { data } = await backendApi.get(`/students/${studentId}/transcript-history`);
  return data;
}
