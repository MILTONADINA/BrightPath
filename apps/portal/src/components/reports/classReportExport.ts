// Pure helpers for the Class Performance "Export Report" flow.
// Extracted so the data-enrichment (where the Map-vs-object bug lived) is
// unit-testable without driving the full component + Radix selects.

export type EnrichedGrade = {
  score: number | null;
  student_id: string;
  assessment_id: string;
  assessments?: { name?: string } | null;
};

export type EnrollmentRowType = {
  student_id: string;
  students: { profile_id: string | null } | null;
};

export interface ClassPerformanceData {
  grades?: EnrichedGrade[];
  students?: EnrollmentRowType[];
  // The get-class-performance edge function returns this as a JSON object
  // (Record<string,string>) keyed by profile id — NOT a Map.
  profileMap?: Record<string, string>;
}

// A type alias (not an interface) so rows stay assignable to the generic
// Record<string, unknown>[] spreadsheet exporter.
export type ClassPerformanceExportRow = {
  Student: string;
  Assessment: string;
  Score: number | 'N/A';
};

export function formatScoreRange(
  lowestScore: number | null | undefined,
  highestScore: number | null | undefined,
): string {
  return lowestScore == null || highestScore == null
    ? 'No scores'
    : `${lowestScore} - ${highestScore}`;
}

export function buildClassPerformanceExportRows(
  performanceData: ClassPerformanceData,
): ClassPerformanceExportRow[] {
  const grades = performanceData.grades || [];
  const students = performanceData.students || [];
  const profileMap = performanceData.profileMap || {};

  return grades.map((grade) => {
    const enrollment = students.find((s) => s.student_id === grade.student_id);
    const profileId = enrollment?.students?.profile_id;
    const studentName = profileMap[profileId || ''] || 'N/A';

    return {
      Student: studentName,
      Assessment: grade.assessments?.name || 'N/A',
      Score: grade.score ?? 'N/A',
    };
  });
}
