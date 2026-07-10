/**
 * Types for AssessmentDetail page
 */

export type GradeStatus =
  | "draft"
  | "submitted"
  | "hod_verified"
  | "exam_verified"
  | "released";

// The /detail response carries the raw assessments.status
// (draft/submitted/published/verified/released), not the portal GradeStatus
// enum. Reading a non-existent `grade_status` pinned the workflow UI at 'draft'
// forever; an unmapped value also crashes STATUS_CONFIG[currentStatus]. Map it.
const BACKEND_STATUS_TO_GRADE: Record<string, GradeStatus> = {
  draft: "draft",
  submitted: "submitted",
  published: "submitted",
  verified: "hod_verified",
  released: "released",
};

export function toGradeStatus(status?: string): GradeStatus {
  return (status && BACKEND_STATUS_TO_GRADE[status]) || "draft";
}
