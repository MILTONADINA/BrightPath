/**
 * Students API — Dashboard Extended (Parent Dashboard, Student Home Page helpers)
 */

import { backendApi } from '../backendApi';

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
    `/students/by-profile/${profileId}/with-enrollments`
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
