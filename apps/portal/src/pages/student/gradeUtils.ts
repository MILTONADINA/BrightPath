/**
 * Grade utility types and functions
 */

import { DetailedGrade } from "@/lib/api/student-portal";
import type { GradeScaleItem } from "@/lib/api/grades";

export interface SubjectPerformance {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  grades: DetailedGrade[];
  average: number;
  /** The school's band label, or null when the tenant configured no scale. */
  letterGrade: string | null;
}

export interface OverallStats {
  average: number;
  grade: string | null;
  totalGrades: number;
}

/**
 * Letter for a percentage, using the SCHOOL'S bands — or null.
 *
 * This file used to carry a private 12-band ladder ("A", "A-", "B+", "B", "B-",
 * "C+", "C", "C-", "D+", "D", "E") that no school configured and that no other
 * surface uses. The page then showed the backend-stamped letter on each
 * assessment badge and this invented letter on the subject average and the
 * overall card — two grading systems on one screen, from the same marks. A
 * tenant whose scale is Distinction/Merit/Pass saw "B+" for a subject average
 * and "MERIT" on the rows underneath it.
 *
 * Mirrors backend/src/grades/grades-scale.helper.ts calculateLetterGrade:
 * highest lower-bound first, the lowest band as the floor. Inactive bands are
 * excluded (a band a school retired must not be awarded). With NO scale it
 * returns null and the caller shows the percentage alone — inventing a ladder
 * is what caused the contradiction.
 */
export function letterFromScale(
  percentage: number,
  bands: GradeScaleItem[] | undefined | null
): string | null {
  const active = (bands ?? []).filter(
    (b) => b.is_active !== false && (b.grade ?? "").trim() !== ""
  );
  if (active.length === 0) return null;
  const sorted = [...active].sort(
    (a, b) => Number(b.min_score ?? 0) - Number(a.min_score ?? 0)
  );
  for (const band of sorted) {
    if (percentage >= Number(band.min_score ?? 0)) return band.grade;
  }
  return sorted[sorted.length - 1].grade;
}

/** Group grades by subject and calculate per-subject performance */
export function computeSubjectPerformance(
  grades: DetailedGrade[],
  bands?: GradeScaleItem[] | null
): SubjectPerformance[] {
  const subjectMap = new Map<string, SubjectPerformance>();

  grades.forEach((grade) => {
    if (!grade.subjects) return;

    const course = grade.subjects;
    const existing = subjectMap.get(course.id);

    if (existing) {
      existing.grades.push(grade);
    } else {
      subjectMap.set(course.id, {
        subjectId: course.id,
        subjectName: course.name,
        subjectCode: course.code,
        grades: [grade],
        average: 0,
        letterGrade: null,
      });
    }
  });

  // Calculate averages
  subjectMap.forEach((subject) => {
    if (subject.grades.length > 0) {
      const totalScore = subject.grades.reduce(
        (sum, g) => sum + Number(g.marks_obtained || 0),
        0
      );
      const totalPossible = subject.grades.reduce(
        (sum, g) => sum + Number(g.assessments?.max_marks || 100),
        0
      );
      const percentage = totalPossible > 0 ? (totalScore / totalPossible) * 100 : 0;
      subject.average = Math.round(percentage * 10) / 10;
      subject.letterGrade = letterFromScale(percentage, bands);
    }
  });

  return Array.from(subjectMap.values()).sort((a, b) =>
    a.subjectName.localeCompare(b.subjectName)
  );
}

/** Compute overall stats from subject performance */
export function computeOverallStats(
  subjectPerformance: SubjectPerformance[],
  totalGradeCount: number,
  bands?: GradeScaleItem[] | null
): OverallStats {
  if (subjectPerformance.length === 0) {
    return { average: 0, grade: "N/A", totalGrades: 0 };
  }

  const totalAverage =
    subjectPerformance.reduce((sum, s) => sum + s.average, 0) /
    subjectPerformance.length;

  return {
    average: Math.round(totalAverage * 10) / 10,
    grade: letterFromScale(totalAverage, bands),
    totalGrades: totalGradeCount,
  };
}
