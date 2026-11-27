// Canonical list — MUST match the backend AssessmentType enum
// (backend/src/assessments/dto/create-assessment.dto.ts), which is bound via
// @IsEnum and rejects any other value with a 400. Single source of truth for
// every portal assessment-type dropdown (grades + exam-officer). Do NOT add
// options the backend does not accept (e.g. test/homework/practical).
export const ASSESSMENT_TYPES = [
  { value: "exam", label: "Exam" },
  { value: "quiz", label: "Quiz" },
  { value: "assignment", label: "Assignment" },
  { value: "project", label: "Project" },
  { value: "cat", label: "CAT" },
  { value: "midterm", label: "Midterm" },
  { value: "final", label: "Final" },
] as const;

export type AssessmentType = (typeof ASSESSMENT_TYPES)[number]["value"];

export const PASS_MARK_DEFAULT = 50;

export const ASSESSMENT_STATUS = {
  DRAFT: "draft",
  PUBLISHED: "published",
  COMPLETED: "completed",
  GRADED: "graded",
} as const;

export type AssessmentStatus =
  (typeof ASSESSMENT_STATUS)[keyof typeof ASSESSMENT_STATUS];
