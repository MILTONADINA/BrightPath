/**
 * Grade utility types and functions
 */

import { DetailedGrade } from "@/lib/api/student-portal";
import type { GradeScaleItem } from "@/lib/api/grades";
import { letterFromScale } from "@/lib/grades/letter-from-scale";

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
 * Re-exported from the one shared implementation (@/lib/grades/letter-from-scale)
 * so the student page and the parent dashboard cannot drift apart again. This
 * file used to carry a private 12-band ladder ("A", "A-", "B+", "B", "B-",
 * "C+", "C", "C-", "D+", "D", "E") that no school configured; the parent
 * dashboard carried a second copy of the same ladder in useStudentStats.
 */
export { letterFromScale };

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
