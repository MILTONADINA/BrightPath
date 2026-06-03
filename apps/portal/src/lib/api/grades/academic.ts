/**
 * Grades API — Academic Performance, GPA, Enrollments
 */

import { backendApi } from '../backendApi';

// ACADEMIC PERFORMANCE & GPA
// ============================================================================

export interface AcademicPerformance {
  average: number;
  averageGrade: string;
  totalSubjects: number;
  passedSubjects: number;
  rank?: number;
  classAverage?: number;
}

export async function fetchStudentAcademicPerformance(
  studentId: string,
  termId: string,
  _tenantId: string
): Promise<AcademicPerformance> {
  const { data } = await backendApi.get<AcademicPerformance>(
    `/grades/students/${studentId}/performance`,
    { params: { termId } }
  );
  return data;
}

export interface GPARecord {
  id: string;
  term_id: string;
  term_name?: string;
  gpa: number;
  credits: number;
  academic_standing?: string;
}

export async function fetchStudentGPARecords(userId: string): Promise<GPARecord[]> {
  const { data } = await backendApi.get<GPARecord[]>(`/grades/students/${userId}/gpa`);
  return data;
}

// ============================================================================
// ASSESSMENT DETAIL & STATS
// ============================================================================

// COURSE ENROLLMENTS
// ============================================================================

export interface StudentEnrollment {
  id: string;
  student_id: string;
  course_id: string;
  course_name?: string;
  course_code?: string;
  credit_hours: number;
  grade?: string;
  grade_points?: number;
  status: 'enrolled' | 'completed' | 'withdrawn' | 'failed';
  enrolled_at: string;
  completed_at?: string;
}

export async function fetchStudentEnrollments(
  studentId: string
): Promise<StudentEnrollment[]> {
  const { data } = await backendApi.get<StudentEnrollment[]>(
    `/grades/students/${studentId}/enrollments`
  );
  return data;
}

export async function createCourseEnrollment(
  studentId: string,
  courseId: string,
  termId?: string
): Promise<StudentEnrollment> {
  const { data } = await backendApi.post<StudentEnrollment>(
    `/grades/students/${studentId}/enrollments`,
    { courseId, termId }
  );
  return data;
}

export async function updateEnrollmentGrade(
  enrollmentId: string,
  grade: string,
  gradePoints: number
): Promise<StudentEnrollment> {
  const { data } = await backendApi.patch<StudentEnrollment>(
    `/grades/enrollments/${enrollmentId}`,
    { grade, gradePoints }
  );
  return data;
}

// ============================================================================
// GPA CALCULATIONS
// ============================================================================

export interface StudentGPA {
  student_id: string;
  cumulative_gpa: number;
  term_gpa?: number;
  total_credits: number;
  total_grade_points: number;
}

export async function fetchStudentGPA(studentId: string): Promise<StudentGPA> {
  const { data } = await backendApi.get<StudentGPA>(
    `/grades/students/${studentId}/gpa/current`
  );
  return data;
}

export async function calculateStudentGPA(
  studentId: string,
  termId?: string
): Promise<StudentGPA> {
  const { data } = await backendApi.post<StudentGPA>(
    `/grades/students/${studentId}/gpa/calculate`,
    { termId }
  );
  return data;
}
