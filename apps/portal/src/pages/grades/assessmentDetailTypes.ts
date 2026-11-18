/**
 * Legacy assessment workflow status mapping.
 *
 * AssessmentDetail no longer drives the legacy verify/release workflow; its
 * review surface uses the feature-01 grade version states from
 * `@/lib/api/academic-publication/grade-reviews`. `toGradeStatus` is kept for
 * the remaining legacy caller (GradeEntryForm) only and must not gate any
 * moderation, approval or publication decision.
 */

export type GradeStatus =
  | "draft"
  | "submitted"
  | "verified"
  | "released";

// The /detail response carries the raw assessments.status
// (draft/submitted/published/verified/released), not the portal GradeStatus
// enum. Reading a non-existent `grade_status` pinned the workflow UI at 'draft'
// forever; an unmapped value also crashes STATUS_CONFIG[currentStatus]. Map it.
const BACKEND_STATUS_TO_GRADE: Record<string, GradeStatus> = {
  draft: "draft",
  submitted: "submitted",
  published: "submitted",
  verified: "verified",
  released: "released",
};

export function toGradeStatus(status?: string): GradeStatus {
  return (status && BACKEND_STATUS_TO_GRADE[status]) || "draft";
}
