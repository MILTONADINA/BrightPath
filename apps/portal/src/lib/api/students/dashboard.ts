import { backendApi } from '../backendApi';
import { prodConsole } from '@/lib/production-logger';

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
