/**
 * Grade entry - pure helpers (no React hooks)
 */

import { calculateGrade } from "@/lib/grades/autoCalculate";

export interface GradeData {
  score: number | null;
  grade: string;
  remarks: string;
}

export interface StudentInfo {
  id: string;
  name: string;
  admissionNumber: string;
}

/**
 * The assessment fields {@link buildGradesToSave} needs to satisfy the backend
 * CreateGradeDto / EnterGradeInput contract. The marks divisor lives under
 * either `max_marks` (api/grades core type) or `total_marks` (db type) depending
 * on the source query, so both are accepted and coalesced.
 */
export interface GradeAssessmentInfo {
  id?: string;
  subject_id?: string | null;
  class_id?: string | null;
  term_id?: string | null;
  max_marks?: number | null;
  total_marks?: number | null;
}

/**
 * R78: the marks divisor, resolved the SAME way everywhere. The backend column
 * is `max_marks` (assessments.max_marks); `total_marks` only exists on legacy
 * generated db types. Reading `total_marks` alone yields undefined against the
 * real API payload, so a percentage/letter grade silently fell back to a /100
 * divisor — an assessment out of 50 scored every mark at half its true
 * percentage. Always resolve through here.
 */
export function resolveMaxMarks(
  assessment: GradeAssessmentInfo | null | undefined,
): number | undefined {
  return assessment?.max_marks ?? assessment?.total_marks ?? undefined;
}

/**
 * The on-the-wire grade row consumed by useBulkUpsertGrades →
 * bulkUpsertGrades → POST /grades/bulk-upsert. MUST match the backend
 * CreateGradeDto whitelist (marks_obtained / letter_grade + the required
 * subject_id / class_id / term_id / max_marks UUIDs+int). Any extra key
 * (e.g. the legacy `score`/`grade`) is rejected by forbidNonWhitelisted (400),
 * and a missing required field fails @IsUUID/@IsInt (400). tenant_id is
 * injected downstream by useBulkUpsertGrades, so it is intentionally omitted
 * here.
 */
export interface GradeUpsertRow {
  assessment_id: string;
  student_id: string;
  subject_id: string;
  class_id: string;
  term_id: string;
  marks_obtained: number;
  max_marks: number;
  letter_grade?: string;
  remarks?: string;
}

export function buildGradesToSave(
  assessmentId: string | undefined,
  grades: Record<string, GradeData>,
  assessment: GradeAssessmentInfo | undefined
): GradeUpsertRow[] {
  if (!assessmentId || !assessment) return [];

  // The bulk-upsert DTO REQUIRES these UUIDs + the marks divisor; without them
  // every row would 400 at the ValidationPipe. Bail out (rather than emit an
  // invalid payload) so the caller can surface a clear error instead of a
  // server-side 400 / silent offline-queue of a broken shape.
  const subjectId = assessment.subject_id ?? undefined;
  const classId = assessment.class_id ?? undefined;
  const termId = assessment.term_id ?? undefined;
  const maxMarks = assessment.max_marks ?? assessment.total_marks ?? undefined;
  if (!subjectId || !classId || !termId || !maxMarks) return [];

  return Object.entries(grades)
    .filter(
      ([, gradeData]) => gradeData.score !== null && gradeData.score !== undefined
    )
    .map(([studentId, gradeData]) => {
      if (gradeData.score === null || gradeData.score === undefined) {
        throw new Error(`Invalid score for student ${studentId}`);
      }
      const row: GradeUpsertRow = {
        assessment_id: assessmentId,
        student_id: studentId,
        subject_id: subjectId,
        class_id: classId,
        term_id: termId,
        marks_obtained: gradeData.score,
        max_marks: maxMarks,
      };
      if (gradeData.grade) row.letter_grade = gradeData.grade;
      if (gradeData.remarks) row.remarks = gradeData.remarks;
      return row;
    });
}

/**
 * SG-8 product-funnel payload for a `grade_entry` PostHog event.
 * Kept as a pure helper so the instrumentation contract is unit-testable
 * without rendering the full useGradeEntry hook (its transitive dependency
 * chain exceeds the Vitest worker heap — see useGradeEntry.test.ts).
 */
export function buildGradeEntryEvent(
  subjectId: string | undefined,
  studentCount: number
): { subject_id: string | null; student_count: number } {
  return {
    subject_id: subjectId ?? null,
    student_count: studentCount,
  };
}

export function computeGradeOnScoreChange(
  studentId: string,
  score: string,
  assessmentTotalMarks: number | undefined,
  current: GradeData
): GradeData {
  const scoreValue = score === "" ? null : parseFloat(score);

  if (scoreValue !== null && assessmentTotalMarks) {
    const percentage = (scoreValue / assessmentTotalMarks) * 100;
    const { grade } = calculateGrade(percentage);
    return { ...current, score: scoreValue, grade };
  }
  return { ...current, score: scoreValue, grade: "" };
}
