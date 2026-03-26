export const ASSESSMENT_TYPES = [
  { value: "exam", label: "Exam" },
  { value: "test", label: "Test" },
  { value: "quiz", label: "Quiz" },
  { value: "assignment", label: "Assignment" },
  { value: "project", label: "Project" },
  { value: "homework", label: "Homework" },
  { value: "practical", label: "Practical" },
] as const;

export type AssessmentType = (typeof ASSESSMENT_TYPES)[number]["value"];

export const GRADE_RANGES = [
  { min: 90, max: 100, grade: "A", color: "text-success", label: "Excellent" },
  { min: 80, max: 89, grade: "B", color: "text-primary", label: "Good" },
  { min: 70, max: 79, grade: "C", color: "text-info", label: "Average" },
  {
    min: 60,
    max: 69,
    grade: "D",
    color: "text-warning",
    label: "Below Average",
  },
  { min: 0, max: 59, grade: "F", color: "text-destructive", label: "Fail" },
] as const;

export const PASS_MARK_DEFAULT = 50;

export const ASSESSMENT_STATUS = {
  DRAFT: "draft",
  PUBLISHED: "published",
  COMPLETED: "completed",
  GRADED: "graded",
} as const;

export type AssessmentStatus =
  (typeof ASSESSMENT_STATUS)[keyof typeof ASSESSMENT_STATUS];
