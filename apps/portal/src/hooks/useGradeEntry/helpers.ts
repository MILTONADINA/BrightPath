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

export function buildGradesToSave(
  assessmentId: string | undefined,
  grades: Record<string, GradeData>
) {
  if (!assessmentId) return [];
  return Object.entries(grades)
    .filter(
      ([, gradeData]) => gradeData.score !== null && gradeData.score !== undefined
    )
    .map(([studentId, gradeData]) => {
      if (gradeData.score === null || gradeData.score === undefined) {
        throw new Error(`Invalid score for student ${studentId}`);
      }
      return {
        assessment_id: assessmentId,
        student_id: studentId,
        score: gradeData.score,
        grade: gradeData.grade,
        remarks: gradeData.remarks || null,
      };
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
