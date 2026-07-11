/**
 * Grades API — Types, Grade Entry & Management, Data Fetching
 */

import { backendApi } from '../backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface GradeSubjectInfo {
  id: string;
  name: string;
  code?: string;
  category?: string;
}

export interface GradeWithSubject {
  id: string;
  term_id?: string;
  subject_id: string;
  marks_obtained: number;
  max_marks: number;
  percentage?: number;
  letter_grade?: string | null;
  remarks?: string | null;
  subjects: GradeSubjectInfo;
  name?: string;
  code?: string;
  category?: string;
}

export interface Grade {
  id: string;
  tenant_id: string;
  student_id: string;
  subject_id: string;
  assessment_id: string;
  class_id: string;
  term_id: string;
  marks_obtained: number;
  max_marks: number;
  percentage: number;
  letter_grade?: string | null;
  points?: number | null;
  remarks?: string | null;
  entered_by: string;
  entered_at: string;
  verified_by?: string | null;
  verified_at?: string | null;
  created_at: string;
  updated_at: string;
}

export type AssessmentType =
  | 'cat'
  | 'exam'
  | 'assignment'
  | 'project'
  | 'practical'
  | 'quiz';

export type AssessmentStatus =
  | 'draft'
  | 'published'
  | 'submitted'
  | 'verified'
  | 'released';

export interface Assessment {
  id: string;
  tenant_id: string;
  term_id?: string | null;
  name: string;
  type: AssessmentType;
  weight: number;
  max_marks: number;
  due_date?: string | null;
  date?: string | null;
  status: AssessmentStatus;
  subject_id?: string;
  class_section_id?: string;
  class_id?: string;
  created_at: string;
  updated_at: string;
  courses?: { id?: string; name: string } | null;
  // Backend ASSESSMENT_INCLUDE populates `subjects` (name/code), not `courses`.
  subjects?: { id?: string; name?: string; code?: string } | null;
  classes?: { id?: string; name: string } | null;
}

export interface EnterGradeInput {
  student_id: string;
  subject_id: string;
  assessment_id: string;
  class_id: string;
  term_id: string;
  marks_obtained: number;
  max_marks: number;
  letter_grade?: string;
  points?: number;
  remarks?: string;
}

export interface GradeStatistics {
  count: number;
  average: number;
  passRate: number;
  failRate?: number;
  highest?: number;
  lowest?: number;
}

export interface GradingSystem {
  system_type: 'percentage' | 'letter' | 'points';
  is_active?: boolean;
  is_default?: boolean;
}

export interface SetupGradingSystemsInput {
  grading_systems: GradingSystem[];
}

export interface BulkGradeUpdate {
  tenant_id: string;
  student_id: string;
  subject_id: string;
  assessment_id: string;
  term_id: string;
  class_id: string;
  marks_obtained: number;
  max_marks: number;
  letter_grade?: string;
  points?: number;
  remarks?: string;
}

// ============================================================================
// GRADE ENTRY & MANAGEMENT
// ============================================================================

interface RawGradeWithSubject extends Grade {
  subjects?: GradeSubjectInfo;
}

export async function enterGrade(input: EnterGradeInput): Promise<Grade> {
  const { data } = await backendApi.post<Grade>('/grades/upsert', input);
  return data;
}

export async function bulkEnterGrades(
  grades: EnterGradeInput[]
): Promise<Grade[]> {
  const { data } = await backendApi.post<Grade[]>('/grades/bulk-upsert', grades);
  return data;
}

export async function updateGrade(
  gradeId: string,
  input: Partial<EnterGradeInput>
): Promise<Grade> {
  const { data } = await backendApi.patch<Grade>(`/grades/${gradeId}`, input);
  return data;
}

export async function upsertGrade(
  input: EnterGradeInput & { tenant_id: string }
): Promise<Grade> {
  const { data } = await backendApi.post<Grade>('/grades/upsert', input);
  return data;
}

export async function bulkUpsertGrades(
  grades: (EnterGradeInput & { tenant_id: string })[]
): Promise<Grade[]> {
  const { data } = await backendApi.post<Grade[]>('/grades/bulk-upsert', grades);
  return data;
}

export async function verifyGrade(gradeId: string): Promise<Grade> {
  const { data } = await backendApi.post<Grade>(`/grades/${gradeId}/publish`);
  return data;
}

export async function deleteGrade(gradeId: string): Promise<void> {
  await backendApi.delete(`/grades/${gradeId}`);
}

// ============================================================================
// DATA FETCHING
// ============================================================================

export async function fetchStudentGrades(
  studentId: string,
  termId?: string
): Promise<GradeWithSubject[]> {
  // termId is optional: when undefined, axios drops the param and the backend
  // returns ALL of the student's grades (parent grades view aggregates terms).
  const { data } = await backendApi.get<RawGradeWithSubject[]>(
    `/grades/student/${studentId}`,
    { params: { termId } }
  );

  return data.map((g) => ({
    ...g,
    subjects: g.subjects ?? { id: g.subject_id, name: 'Unknown' },
    name: g.subjects?.name,
    code: g.subjects?.code,
    category: g.subjects?.category,
  }));
}

export async function fetchClassGrades(
  classId: string,
  subjectId: string,
  assessmentId: string
): Promise<Grade[]> {
  const { data } = await backendApi.get<Grade[] | { data: Grade[] }>('/grades', {
    params: { classId, subjectId, assessmentId },
  });
  // GET /grades paginates ({ data, meta }); backendApi unwraps only the outer
  // {success,data} envelope, so `data` is the inner page object — return its array.
  return Array.isArray(data) ? data : (data?.data ?? []);
}

export async function fetchAssessmentGrades(
  assessmentId: string
): Promise<Grade[]> {
  const { data } = await backendApi.get<Grade[]>(
    `/assessments/${assessmentId}/grades`
  );
  return data;
}

export async function getGradeStatistics(
  classId: string,
  subjectId: string,
  assessmentId: string
): Promise<GradeStatistics> {
  const { data } = await backendApi.get<GradeStatistics>('/grades/statistics', {
    params: { classId, subjectId, assessmentId },
  });
  return data;
}

// ============================================================================
// BULK & GRADING SYSTEMS
// ============================================================================

export async function setupGradingSystems(input: SetupGradingSystemsInput) {
  const { data } = await backendApi.post('/grades/grading-systems', input);
  return data;
}

/**
 * Bulk save grades via POST /grades/bulk-upsert. The endpoint takes a BARE
 * ARRAY of CreateGradeDto (validated by BulkGradesArrayPipe — no { updates }
 * wrapper) and returns the BARE ARRAY of upserted grade rows. The legacy
 * POST /grades/bulk-update route does not exist (404). The saved-count is
 * derived from the returned array length.
 */
export async function bulkUpdateGrades(
  updates: BulkGradeUpdate[]
): Promise<{ success: number; failed: number }> {
  const { data } = await backendApi.post<Grade[]>('/grades/bulk-upsert', updates);
  const saved = Array.isArray(data) ? data.length : 0;
  return { success: saved, failed: updates.length - saved };
}

export async function generateReportCard(
  studentId: string,
  termId: string
): Promise<Blob> {
  const response = await backendApi.get(`/report-cards/student/${studentId}`, {
    params: { termId },
    responseType: 'blob',
  });
  return response.data;
}

/**
 * Convert letter grade to GPA points
 */
export function gradeToPoints(grade: string): number | null {
  const map: Record<string, number> = {
    'A+': 4.0, 'A': 4.0, 'A-': 3.7,
    'B+': 3.3, 'B': 3.0, 'B-': 2.7,
    'C+': 2.3, 'C': 2.0, 'C-': 1.7,
    'D+': 1.3, 'D': 1.0, 'D-': 0.7,
    'F': 0.0, 'E': 0.0,
  };
  return map[grade.toUpperCase()] ?? null;
}
