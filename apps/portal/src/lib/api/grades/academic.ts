/**
 * Grades API — Academic Performance, GPA, Enrollments
 *
 * Tertiary academic-standing / GPA / course-enrollment surfaces (Course Credits
 * and Academic Standing pages) are tertiary-only features that are not yet
 * served by the backend. Until those endpoints exist, a 404 (feature absent)
 * is treated as an empty result so the pages render their EmptyState instead of
 * a hard "Failed to load" ErrorState. The studentId stays in the path and the
 * tenant is always derived server-side from the JWT — callers must never pass a
 * tenant id into the path segment.
 */

import axios from 'axios';
import { backendApi } from '../backendApi';

/**
 * Returns `fallback` when the backend responds 404 (endpoint not yet built);
 * re-throws every other error so genuine failures still surface to the caller.
 */
function fallbackOn404<T>(error: unknown, fallback: T): T {
  if (axios.isAxiosError(error) && error.response?.status === 404) {
    return fallback;
  }
  throw error;
}

// ============================================================================
// ACADEMIC PERFORMANCE & GPA
// ============================================================================

export interface AcademicPerformance {
  average: number;
  averageGrade: string;
  totalSubjects: number;
  passedSubjects: number | null;
  rank?: number;
  classAverage?: number;
}

const EMPTY_PERFORMANCE: AcademicPerformance = {
  average: 0,
  averageGrade: '-',
  totalSubjects: 0,
  passedSubjects: 0,
};

export async function fetchStudentAcademicPerformance(
  studentId: string,
  termId: string,
  _tenantId: string
): Promise<AcademicPerformance> {
  try {
    const { data } = await backendApi.get<AcademicPerformance>(
      `/grades/students/${studentId}/performance`,
      { params: { termId } }
    );
    return data;
  } catch (error) {
    return fallbackOn404(error, { ...EMPTY_PERFORMANCE });
  }
}

export interface GPARecord {
  id: string;
  term_id?: string;
  term_name?: string;
  gpa_type?: 'term' | 'cumulative' | 'major';
  gpa: number;
  credits?: number;
  credits_earned?: number;
  credits_attempted?: number;
  academic_standing?: string;
}

export async function fetchStudentGPARecords(): Promise<GPARecord[]> {
  try {
    const { data } = await backendApi.get<GPARecord[]>('/grades/me/gpa');
    return data;
  } catch (error) {
    return fallbackOn404(error, [] as GPARecord[]);
  }
}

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

/**
 * `_tenantId` is accepted for call-site symmetry only — tenant scope is derived
 * server-side from the JWT, never trusted from the client. The studentId is the
 * path segment.
 */
export interface StudentEnrollmentsPage {
  data: StudentEnrollment[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}

const EMPTY_ENROLLMENTS_PAGE: StudentEnrollmentsPage = {
  data: [],
  meta: { total: 0, limit: 0, hasMore: false, nextCursor: null },
};

/** One keyset page of a student's enrollments (INV-TRUTH-022). */
export async function fetchStudentEnrollments(
  _tenantId: string,
  studentId: string,
  termId?: string,
  after?: string
): Promise<StudentEnrollmentsPage> {
  const params = {
    ...(termId ? { termId } : {}),
    ...(after ? { after } : {}),
  };
  try {
    const { data } = await backendApi.get<StudentEnrollmentsPage>(
      `/grades/students/${studentId}/enrollments`,
      { params: Object.keys(params).length > 0 ? params : undefined }
    );
    return data;
  } catch (error) {
    return fallbackOn404(error, EMPTY_ENROLLMENTS_PAGE);
  }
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
  gradePoints?: number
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

/**
 * The Course Credits page renders GPA as a list (term / cumulative / major
 * breakdown), so this returns `GPARecord[]`. `_tenantId` is accepted for
 * call-site symmetry only — tenant scope is derived server-side from the JWT.
 */
export async function fetchStudentGPA(
  _tenantId: string,
  studentId: string
): Promise<GPARecord[]> {
  try {
    const { data } = await backendApi.get<GPARecord[]>(
      `/grades/students/${studentId}/gpa/current`
    );
    return data;
  } catch (error) {
    return fallbackOn404(error, [] as GPARecord[]);
  }
}

export async function calculateStudentGPA(
  studentId: string,
  termId?: string,
  gpaType: 'term' | 'cumulative' | 'major' = 'cumulative'
): Promise<StudentGPA> {
  const { data } = await backendApi.post<StudentGPA>(
    `/grades/students/${studentId}/gpa/calculate`,
    { termId, gpaType }
  );
  return data;
}
