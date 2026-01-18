/**
 * Students API Service
 *
 * Handles student management, dashboard, grades, fees, attendance, and related operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

// ============================================================================
// CORE TYPES
// ============================================================================

export interface ActivityItem {
  id: string;
  type: string;
  description: string;
  timestamp: string;
  // Icon and Color will be handled by the UI based on type
  score?: string;
  amount?: string;
  metadata?: Record<string, unknown>;
}

// ... existing code ...

export interface Student {
  id: string;
  tenant_id: string;
  organization_id: string;
  admission_number: string;
  first_name: string;
  middle_name?: string | null;
  last_name: string;
  preferred_name?: string | null;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
  nationality?: string | null;
  national_id?: string | null;
  photo_url?: string | null;
  current_status: 'active' | 'graduated' | 'withdrawn' | 'transferred' | 'suspended';
  enrollment_date: string;
  graduation_date?: string | null;
  withdrawal_date?: string | null;
  withdrawal_reason?: string | null;
  special_needs?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface CreateStudentInput {
  organization_id: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  preferred_name?: string;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
  nationality?: string;
  national_id?: string;
  enrollment_date: string;
  special_needs?: string;
  notes?: string;
}

export interface UpdateStudentInput extends Partial<CreateStudentInput> {
  admission_number?: string;
  photo_url?: string;
  current_status?: 'active' | 'graduated' | 'withdrawn' | 'transferred' | 'suspended';
  graduation_date?: string;
  withdrawal_date?: string;
  withdrawal_reason?: string;
}

export interface StudentsListParams {
  organizationId?: string;
  status?: Student['current_status'];
  search?: string;
  gradeLevel?: string;
  classId?: string;
  limit?: number;
  offset?: number;
}

// ============================================================================
// CORE STUDENT OPERATIONS
// ============================================================================

/**
 * Fetch list of students with filters
 */
export async function fetchStudents(params: StudentsListParams = {}): Promise<{
  students: Student[];
  total: number;
}> {
  const page = params.offset && params.limit ? Math.floor(params.offset / params.limit) + 1 : 1;
  const { data } = await backendApi.get<{ data: Student[]; meta: { total: number } }>('/students', {
    params: {
      page,
      limit: params.limit,
      search: params.search,
      status: params.status,
      class_id: params.classId,
    },
  });

  return {
    students: data.data,
    total: data.meta.total,
  };
}

/**
 * Fetch single student by ID
 */
export async function fetchStudentById(id: string): Promise<Student> {
  const { data } = await backendApi.get<Student>(`/students/${id}`);
  return data;
}

/**
 * Create new student
 */
export async function createStudent(input: CreateStudentInput): Promise<Student> {
  const { data } = await backendApi.post<Student>('/students', input);
  return data;
}

/**
 * Update existing student
 */
export async function updateStudent(id: string, input: UpdateStudentInput): Promise<Student> {
  const { data } = await backendApi.patch<Student>(`/students/${id}`, input);
  return data;
}

/**
 * Soft delete student
 */
export async function deleteStudent(id: string): Promise<void> {
  await backendApi.delete(`/students/${id}`);
}

/**
 * Get student statistics
 */
export async function getStudentStats(_organizationId?: string): Promise<{ total: number }> {
  const { data } = await backendApi.get<{ total: number }>('/students/stats');
  return data;
}

/**
 * Bulk import students
 */
export async function bulkImportStudents(students: CreateStudentInput[]): Promise<Student[]> {
  const { data } = await backendApi.post<Student[]>('/students/bulk', { students });
  return data;
}

/**
 * Fetch students for CSV export
 */
export async function fetchStudentsForExport(schoolId: string): Promise<Record<string, unknown>[]> {
  const { data, error } = await supabase
    .from('students')
    .select(`
      admission_number,
      admission_date,
      status,
      guardian_name,
      guardian_phone,
      guardian_email,
      guardian_relationship,
      medical_info,
      profiles!inner (
        full_name,
        email,
        phone,
        date_of_birth,
        gender
      )
    `)
    .eq('profiles.school_id', schoolId);

  if (error) throw error;
  
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data || []).map((s: any) => ({
    full_name: s.profiles?.full_name || null,
    email: s.profiles?.email || null,
    phone: s.profiles?.phone || null,
    date_of_birth: s.profiles?.date_of_birth || null,
    gender: s.profiles?.gender || null,
    admission_number: s.admission_number,
    admission_date: s.admission_date || null,
    status: s.status,
    guardian_name: s.guardian_name || null,
    guardian_phone: s.guardian_phone || null,
    guardian_email: s.guardian_email || null,
    guardian_relationship: s.guardian_relationship || null,
    medical_info: s.medical_info || null,
  }));
}

/**
 * Fetch staff for CSV export
 */
export async function fetchStaffForExport(schoolId: string): Promise<Record<string, unknown>[]> {
  const { data, error } = await supabase
    .from('staff')
    .select(`
      employee_number,
      hire_date,
      profiles!inner (
        full_name,
        email,
        phone
      ),
      user_roles!inner (
        role
      )
    `)
    .eq('profiles.school_id', schoolId);

  if (error) throw error;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data || []).map((s: any) => ({
    full_name: s.profiles?.full_name || null,
    email: s.profiles?.email || null,
    phone: s.profiles?.phone || null,
    employee_number: s.employee_number,
    hire_date: s.hire_date || null,
    role: s.user_roles?.[0]?.role || 'N/A',
  }));
}

// ============================================================================
// STUDENT SERVICES (Certificates, Achievements, Counseling)
// ============================================================================

export interface CounselingSessionInput {
  student_id: string;
  counselor_id: string;
  session_date: string;
  session_type?: string;
  notes?: string;
  [key: string]: unknown;
}

/**
 * Fetch certificates for a student
 */
export async function fetchStudentCertificates(studentId?: string) {
  if (!studentId) return [];
  const { data } = await backendApi.get(`/students/${studentId}/certificates`);
  return data;
}

/**
 * Fetch achievements for a student
 */
export async function fetchStudentAchievements(studentId?: string) {
  if (!studentId) return [];
  const { data } = await backendApi.get(`/students/${studentId}/achievements`);
  return data;
}

/**
 * Fetch counseling sessions for a student or counselor
 */
export async function fetchCounselingSessions(studentId?: string, counselorId?: string) {
  const { data } = await backendApi.get('/students/counseling/sessions', {
    params: { studentId, counselorId },
  });
  return data;
}

/**
 * Create a counseling session
 */
export async function createCounselingSession(session: CounselingSessionInput) {
  const { data } = await backendApi.post('/students/counseling/sessions', session);
  return data;
}

// ============================================================================
// IMPORT STUDENTS (via Backend)
// ============================================================================

export interface StudentImportRecord {
  email?: string;
  admission_number: string;
  full_name: string;
  phone?: string;
  date_of_birth?: string;
  gender?: string;
}

/**
 * Get current user context for import operations
 */
export async function getCurrentUserContext(): Promise<{
  userId: string;
  tenant_id: string;
  school_id?: string;
}> {
  const { data } = await backendApi.get<{
    userId: string;
    tenant_id: string;
    school_id?: string;
  }>('/auth/context');
  return data;
}

/**
 * Import students via backend
 */
export async function importStudentsViaEdgeFunction(
  students: StudentImportRecord[]
): Promise<{ successful: number; failed: number; context: unknown }> {
  const { data } = await backendApi.post<{ successful: number; failed: number; context: unknown }>(
    '/admin/students/import',
    { students, send_invitation_email: true }
  );
  return data;
}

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
  const { data } = await backendApi.get<StudentProfile | null>(`/students/profile/${profileId}`);
  return data;
}

/**
 * Fetch student courses count
 */
export async function fetchStudentCoursesCount(studentId: string, _tenantId?: string): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>(`/students/${studentId}/courses/count`);
  return data.count;
}

/**
 * Fetch student recent grades
 */
export async function fetchStudentRecentGrades(studentId: string, limit = 5): Promise<StudentGrade[]> {
  const { data } = await backendApi.get<StudentGrade[]>(`/grades/student/${studentId}`, {
    params: { limit },
  });
  return data;
}

/**
 * Fetch all student grades
 */
export async function fetchStudentAllGrades(studentId: string): Promise<StudentGrade[]> {
  const { data } = await backendApi.get<StudentGrade[]>(`/grades/student/${studentId}`);
  return data;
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
 */
export async function fetchStudentPayments(studentId: string): Promise<StudentPayment[]> {
  const { data } = await backendApi.get<StudentPayment[]>(`/finance/students/${studentId}/payments`);
  return data;
}

/**
 * Fetch student fee summary
 */
export async function fetchStudentFeeSummary(studentId: string) {
  const { data } = await backendApi.get(`/finance/students/${studentId}/summary`);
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
  const { data } = await backendApi.get<AttendanceRecord[]>(`/attendance/student/${studentId}`, {
    params: { fromDate, toDate },
  });
  return data;
}

/**
 * Fetch student attendance summary
 */
export async function fetchStudentAttendanceSummary(studentId: string) {
  const { data } = await backendApi.get(`/attendance/student/${studentId}/summary`);
  return data;
}

/**
 * Fetch learning materials for student's class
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
    params: { target_audience: 'student', classId },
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

// ============================================================================
// PARENT DASHBOARD HELPERS
// ============================================================================

export interface ParentChildData {
  id: string;
  admission_number: string;
  profile_id: string;
  profiles: { id: string; full_name: string };
  student_enrollments: {
    id: string;
    class_section_id: string;
    class_sections: { name: string };
  }[];
}

/**
 * Fetch all children linked to a parent
 */
export async function fetchChildrenForParent(parentProfileId: string): Promise<ParentChildData[]> {
  const { data } = await backendApi.get<ParentChildData[]>(
    `/parents/${parentProfileId}/children`
  );
  return data;
}

// ============================================================================
// EXTENDED FUNCTIONS - STUDENT HOME PAGE
// ============================================================================

export interface StudentWithEnrollments {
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

export interface StudentGradeWithAssessment {
  id: string;
  score?: number;
  grade?: string;
  subjects?: { id: string; name: string; code?: string };
  assessments?: {
    id: string;
    name: string;
    total_marks?: number;
    date?: string;
  } | null;
}

/**
 * Fetch student profile with enrollments by profile_id
 */
export async function fetchStudentProfileWithEnrollments(
  profileId: string
): Promise<StudentWithEnrollments | null> {
  const { data } = await backendApi.get<StudentWithEnrollments | null>(
    `/students/profile/${profileId}/enrollments`
  );
  return data;
}

/**
 * Fetch student courses count by class ID
 */
export async function fetchStudentCoursesCountByClass(classId: string): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>(`/classes/${classId}/subjects/count`);
  return data.count;
}

/**
 * Fetch recent grades with assessment details
 */
export async function fetchRecentGradesWithAssessments(
  studentId: string,
  limit = 5
): Promise<StudentGradeWithAssessment[]> {
  const { data } = await backendApi.get<StudentGradeWithAssessment[]>(
    `/grades/student/${studentId}/with-assessments`,
    { params: { limit } }
  );
  return data;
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
    console.error("Error in fetchStudentActivities:", error);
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
