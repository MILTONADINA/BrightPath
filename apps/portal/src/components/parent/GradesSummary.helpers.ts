/**
 * Helpers and types for GradesSummary.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

interface GradeWithDetails {
  id: string;
  marks_obtained: number;
  grade: string;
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
  grade: string;
  assessments: GradeWithDetails[];
}

/**
 * Calculate letter grade from percentage
 */
export function calculateLetterGrade(percentage: number): string {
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
  if (percentage >= 35) return "D-";
  return "E";
}

/**
 * Group grades by subject and compute averages
 */
export function computeSubjectPerformance(
  grades: GradeWithDetails[] | undefined
): SubjectPerformance[] {
  if (!grades) return [];

  const subjects: SubjectPerformance[] = grades.reduce((acc, grade) => {
    const subjectName = grade.subjects?.name || "Unknown Subject";
    const subjectCode = grade.subjects?.code || "UNK";

    let subject = acc.find((s) => s.subjectName === subjectName);
    if (!subject) {
      subject = { subjectName, subjectCode, average: 0, grade: "", assessments: [] };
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
      subject.grade = calculateLetterGrade(percentage);
    }
  });

  return subjects;
}
