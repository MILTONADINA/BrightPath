/**
 * Helpers and types for GradesSummary.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import type { GradeScaleItem } from "@/lib/api/grades";
import { letterFromScale } from "@/lib/grades/letter-from-scale";

interface GradeWithDetails {
  id: string;
  marks_obtained: number;
  letter_grade?: string | null;
  remarks: string | null;
  assessments: {
    id: string;
    name: string;
    type: string;
    max_marks: number;
    due_date: string | null;
    is_published: boolean;
  } | null;
  subjects: {
    name: string;
    code: string;
  } | null;
}

export interface SubjectPerformance {
  subjectName: string;
  subjectCode: string;
  average: number;
  /** The school's band label for the average, or null when it has no scale. */
  grade: string | null;
  assessments: GradeWithDetails[];
}

/**
 * INV-CONTRACT-006: this file used to carry its own copy of the private
 * 12-band ladder (A, A-, B+, B, B-, C+, C, C-, D+, D, D-, E) — the same one
 * useStudentStats carried — and lettered every subject average with it. No
 * tenant configures that ladder and the backend stamps none of its labels, so
 * the subject average contradicted the stored letters on the rows beneath it.
 * The subject average is now lettered from the school's own bands, or not at
 * all. Re-exported so callers keep one import site.
 */
export { letterFromScale };

/**
 * Group grades by subject and compute averages
 */
export function computeSubjectPerformance(
  grades: GradeWithDetails[] | undefined,
  bands?: GradeScaleItem[] | null
): SubjectPerformance[] {
  if (!grades) return [];

  const subjects: SubjectPerformance[] = grades.reduce((acc, grade) => {
    const subjectName = grade.subjects?.name || "Unknown Subject";
    const subjectCode = grade.subjects?.code || "UNK";

    let subject = acc.find((s) => s.subjectName === subjectName);
    if (!subject) {
      subject = { subjectName, subjectCode, average: 0, grade: null, assessments: [] };
      acc.push(subject);
    }
    subject.assessments.push(grade);
    return acc;
  }, [] as SubjectPerformance[]);

  subjects.forEach((subject) => {
    if (subject.assessments.length > 0) {
      const totalScore = subject.assessments.reduce(
        (sum, g) => sum + Number(g.marks_obtained || 0),
        0
      );
      const totalPossible = subject.assessments.reduce(
        (sum, g) => sum + Number(g.assessments?.max_marks || 100),
        0
      );
      const percentage = totalPossible > 0 ? (totalScore / totalPossible) * 100 : 0;
      subject.average = Math.round(percentage * 10) / 10;
      subject.grade = letterFromScale(percentage, bands);
    }
  });

  return subjects;
}
