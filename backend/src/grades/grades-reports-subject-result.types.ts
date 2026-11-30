/** Per-subject accumulator for the term report card (extracted from GradesReportsService for the 200-line cap). */
export interface SubjectResult {
  subject: string | null;
  code: string | null;
  assessments: Array<{
    assessment: string;
    type: string | null | undefined;
    marks: number;
    maxMarks: number;
  }>;
  totalPoints: number;
  totalMaxMarks: number;
  weightedGrades: Array<{
    marks_obtained: number | string;
    max_marks: number;
    assessment_id: string;
  }>;
  assessmentWeights: Map<string, number | string | null>;
  assessmentNames: Map<string, string>;
}
