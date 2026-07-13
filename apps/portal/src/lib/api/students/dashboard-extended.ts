/**
 * Students API — Dashboard Extended (Parent Dashboard, Student Home Page helpers)
 */

import { backendApi } from '../backendApi';

// ============================================================================
// PARENT DASHBOARD HELPERS
// ============================================================================

/**
 * Flat row returned by GET /parents/:id/children (see ParentsChildrenService).
 * `id` is the student_guardians link id; `student_id` is the real student id.
 */
interface RawParentChild {
  id: string;
  student_id: string;
  full_name?: string;
  admission_number?: string;
  class_name?: string;
  grade_level?: string;
}

/**
 * Nested shape the 7 parent pages' child selector reads
 * (child.profiles.full_name / child.enrollments[0].classes.name). We remap the
 * flat backend row into it here so a single boundary owns the drift. `id` is the
 * REAL student id (not the link id) so every downstream child-scoped query keyed
 * on child.id (attendance, grades, fees) hits the right student.
 */
export interface ParentChildData {
  id: string;
  admission_number?: string;
  profiles: { id: string; full_name?: string };
  enrollments: { classes: { name: string } }[];
}

/**
 * Fetch all children linked to a parent
 */
export async function fetchChildrenForParent(parentProfileId: string): Promise<ParentChildData[]> {
  const { data } = await backendApi.get<RawParentChild[]>(
    `/parents/${parentProfileId}/children`
  );
  return (data ?? []).map((child) => ({
    id: child.student_id,
    admission_number: child.admission_number,
    profiles: { id: child.student_id, full_name: child.full_name },
    enrollments: child.class_name ? [{ classes: { name: child.class_name } }] : [],
  }));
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
    `/students/by-profile/${profileId}/with-enrollments`
  );
  return data;
}

/**
 * Fetch student courses count by class ID
 */
export async function fetchStudentCoursesCountByClass(classId: string): Promise<number> {
  const { data } = await backendApi.get<unknown[]>(`/classes/${classId}/subjects`);
  return Array.isArray(data) ? data.length : 0;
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
