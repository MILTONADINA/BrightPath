/**
 * Grades API — Types, Grade Entry & Management, Data Fetching
 */

import { backendApi } from '../backendApi';
import { fetchAllStudentGradeRows } from './student-grade-pages';
import type { GradeScaleItem } from './grade-scale';
import { fetchAllClassGradeRows } from './class-grade-pages';
export {
  bulkEnterGrades,
  bulkUpsertGrades,
  bulkUpdateGrades,
} from './bulk-grade-writes';
export type { BulkGradeUpdate } from './bulk-grade-writes';

// ============================================================================
// TYPES
// ============================================================================

export interface GradeSubjectInfo {
  id: string;
  name: string;
  code?: string;
  category?: string;
}

/**
 * The assessment relation GET /grades/student/:studentId actually includes
 * (backend/src/grades/grades-student-pagination.helper.ts —
 * `{ subjects: true, assessments: { include: { terms: true } } }`).
 *
 * It was missing from GradeWithSubject, which is how ChildGrades came to read a
 * `grade` field that exists on no table: with the shape under-specified, nothing
 * flagged the invented key. Declaring the real relation makes a rename a compile
 * error instead of a blank badge.
 */
export interface GradeAssessmentInfo {
  id?: string;
  name?: string | null;
  type?: string | null;
  max_marks?: number | null;
  due_date?: string | null;
  is_published?: boolean | null;
  terms?: { id?: string; name?: string | null } | null;
}

export interface GradeWithSubject {
  id: string;
  term_id?: string;
  subject_id: string;
  marks_obtained: number;
  max_marks: number;
  percentage?: number;
  /**
   * The school's stored letter. `grades.letter_grade` is VARCHAR(5) and is
   * stamped server-side from the TENANT'S configured bands
   * (backend/src/grades/grades-create-letter.helper.ts). There is no `grade`
   * column on any version of the table — do not reintroduce one.
   */
  letter_grade?: string | null;
  remarks?: string | null;
  subjects: GradeSubjectInfo;
  assessments?: GradeAssessmentInfo | null;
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
  'cat' | 'exam' | 'assignment' | 'project' | 'practical' | 'quiz';

export type AssessmentStatus =
  'draft' | 'published' | 'submitted' | 'verified' | 'released';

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
  course_id?: string | null;
  passing_marks?: number | null;
  created_at: string;
  updated_at: string;
  courses?: {
    id?: string;
    name?: string;
    code?: string;
    course_name?: string;
    course_code?: string;
  } | null;
  // Backend ASSESSMENT_INCLUDE populates `subjects` (name/code), not `courses`.
  subjects?: { id?: string; name?: string; code?: string } | null;
  classes?: { id?: string; name: string } | null;
  terms?: { id?: string; name: string; is_current?: boolean } | null;
  _count?: { grades?: number };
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
  /**
   * The grade updated_at the editor last read. Required when the grade already
   * exists (a save against a changed grade is refused as GRADE.STALE_BASE_VERSION);
   * absent on a first entry.
   */
  base_version?: string;
}

export interface GradeStatistics {
  count: number;
  average: number;
  passRate: number;
  failRate?: number;
  highest?: number;
  lowest?: number;
}

/** Backend: assessments/dto/assessment-statistics-response.dto.ts:16,22. */
export interface AssessmentGradeStatistics extends GradeStatistics {
  passed: number;
  failed: number;
}

export interface GradingSystem {
  system_type: 'percentage' | 'letter' | 'points';
  is_active?: boolean;
  is_default?: boolean;
}

export interface SetupGradingSystemsInput {
  grading_systems: GradingSystem[];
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

export async function updateGrade(
  gradeId: string,
  input: Partial<EnterGradeInput>,
): Promise<Grade> {
  const { data } = await backendApi.patch<Grade>(`/grades/${gradeId}`, input);
  return data;
}

export async function upsertGrade(
  input: EnterGradeInput & { tenant_id: string },
): Promise<Grade> {
  const { data } = await backendApi.post<Grade>('/grades/upsert', input);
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
  termId?: string,
  pageSize = 100,
): Promise<GradeWithSubject[]> {
  // termId is optional: when undefined, axios drops the param and the backend
  // returns ALL of the student's grades (parent grades view aggregates terms).
  const data = await fetchAllStudentGradeRows<RawGradeWithSubject>(
    studentId,
    { termId },
    pageSize,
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
  assessmentId: string,
): Promise<Grade[]> {
  return fetchAllClassGradeRows<Grade>(classId, subjectId, assessmentId);
}

export async function fetchAssessmentGrades(
  assessmentId: string,
): Promise<Grade[]> {
  const { data } = await backendApi.get<Grade[]>(
    `/assessments/${assessmentId}/grades`,
  );
  return data;
}

export async function getGradeStatistics(
  classId: string,
  subjectId: string,
  assessmentId: string,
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

export async function generateReportCard(
  studentId: string,
  termId: string,
): Promise<Blob> {
  const response = await backendApi.get(`/report-cards/student/${studentId}`, {
    params: { termId },
    responseType: 'blob',
  });
  return response.data;
}

/** Convert a stored letter with the same tenant scale that assigned it. */
export function gradeToPoints(
  grade: string,
  scale: readonly GradeScaleItem[],
): number | null {
  const normalized = grade.trim().toUpperCase();
  const band = scale.find(
    (candidate) =>
      candidate.is_active !== false &&
      candidate.grade.trim().toUpperCase() === normalized,
  );
  if (!band) return null;
  const points = Number(band.points);
  return Number.isFinite(points) ? points : null;
}
