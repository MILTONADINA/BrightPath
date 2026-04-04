/**
 * Grade utility types and functions
 */

import { DetailedGrade } from "@/lib/api/student-portal";

export interface SubjectPerformance {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  grades: DetailedGrade[];
  average: number;
  letterGrade: string;
}

export interface OverallStats {
  average: number;
  grade: string;
  totalGrades: number;
}

/** Calculate letter grade from percentage */
export function calculateGrade(percentage: number): string {
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "A-";
  if (percentage >= 75) return "B+";
  if (percentage >= 70) return "B";
  if (percentage >= 65) return "B-";
  if (percentage >= 60) return "C+";
  if (percentage >= 55) return "C";
  if (percentage >= 50) return "C-";
  if (percentage >= 45) return "D+";
  if (percentage >= 40) return "D";
  return "E";
}

/** Group grades by subject and calculate per-subject performance */
export function computeSubjectPerformance(grades: DetailedGrade[]): SubjectPerformance[] {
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
        letterGrade: "",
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
      subject.letterGrade = calculateGrade(percentage);
    }
  });

  return Array.from(subjectMap.values()).sort((a, b) =>
    a.subjectName.localeCompare(b.subjectName)
  );
}

/** Compute overall stats from subject performance */
export function computeOverallStats(
  subjectPerformance: SubjectPerformance[],
  totalGradeCount: number
): OverallStats {
  if (subjectPerformance.length === 0) {
    return { average: 0, grade: "N/A", totalGrades: 0 };
  }

  const totalAverage =
    subjectPerformance.reduce((sum, s) => sum + s.average, 0) /
    subjectPerformance.length;

  return {
    average: Math.round(totalAverage * 10) / 10,
    grade: calculateGrade(totalAverage),
    totalGrades: totalGradeCount,
  };
}
