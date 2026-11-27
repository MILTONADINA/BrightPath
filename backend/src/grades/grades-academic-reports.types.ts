/** Shape consumed by apps/portal grades/reports.ts `AssessmentCoverage`. */
export interface AssessmentCoverageRow {
  subject_id: string;
  subject_name: string;
  total_assessments: number;
  graded_count: number;
  coverage_rate: number;
}

/** Shape consumed by apps/portal grades/reports.ts `ProgramRequirement`. */
export interface ProgramRequirementRow {
  id: string;
  program_id: string;
  program_name: string;
  category: string;
  min_credits: number;
  required_courses: string[];
  elective_courses: string[];
}

/** Shape consumed by apps/portal students/dashboard-extended `StudentGradeWithAssessment`. */
export interface GradeWithAssessmentRow {
  id: string;
  score: number;
  grade?: string;
  subjects: { id: string; name: string; code?: string };
  assessments: {
    id: string;
    name: string;
    total_marks?: number;
    date?: string;
  } | null;
}
