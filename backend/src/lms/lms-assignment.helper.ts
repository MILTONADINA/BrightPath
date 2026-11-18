import { Prisma } from '@prisma/client';

/** Portal-facing LMS assignment shape (Decimals numeric, dates as ISO). */
export interface LmsAssignmentView {
  id: string;
  tenant_id: string;
  course_id: string | null;
  course_offering_id: string | null;
  subject_id: string | null;
  class_id: string | null;
  title: string;
  description: string;
  instructions: string | null;
  max_score: number;
  due_date: string | null;
  allow_late_submission: boolean;
  late_penalty_percent: number | null;
  created_by: string;
  is_published: boolean;
  /** Leaf school of the anchor; null for a legacy or tenant-wide offering row. */
  organization_id: string | null;
  anchor_kind: string;
  assignment_version: number;
  lifecycle_state: string;
  policy_version: number | null;
  submission_format: string | null;
  created_at: string;
  updated_at: string;
}

/** Portal-facing assignment submission shape. */
export interface LmsSubmissionView {
  id: string;
  tenant_id: string;
  assignment_id: string;
  student_id: string;
  submission_text: string | null;
  file_urls: string[] | null;
  submitted_at: string | null;
  status: string;
  score: number | null;
  feedback: string | null;
  graded_by: string | null;
  graded_at: string | null;
  created_at: string;
  updated_at: string;
}

type AssignmentRow = Omit<
  Prisma.lms_assignmentsGetPayload<object>,
  'assignment_type' | 'term_id'
>;
type SubmissionRow = Prisma.assignment_submissionsGetPayload<object>;

/**
 * Map a raw lms_assignments row to the portal view. An enabled-path row (anchor_kind other
 * than 'legacy') never reports the mutable late/penalty/published columns: lateness and
 * publication come from versioned records, so the view states the inert values.
 */
export function mapAssignment(a: AssignmentRow): LmsAssignmentView {
  const legacy = (a.anchor_kind ?? 'legacy') === 'legacy';
  return {
    id: a.id,
    tenant_id: a.tenant_id,
    course_id: a.course_id,
    course_offering_id: a.course_offering_id,
    subject_id: a.subject_id,
    class_id: a.class_id,
    title: a.title,
    description: a.description,
    instructions: a.instructions,
    max_score: a.max_score == null ? 0 : Number(a.max_score),
    due_date: a.due_date ? a.due_date.toISOString() : null,
    allow_late_submission: legacy ? (a.allow_late_submission ?? false) : false,
    late_penalty_percent:
      legacy && a.late_penalty_percent != null
        ? Number(a.late_penalty_percent)
        : null,
    created_by: a.created_by,
    is_published: legacy ? a.is_published : a.lifecycle_state === 'published',
    organization_id: a.organization_id ?? null,
    anchor_kind: a.anchor_kind ?? 'legacy',
    assignment_version: a.assignment_version ?? 1,
    lifecycle_state: a.lifecycle_state ?? 'draft',
    policy_version: a.policy_version ?? null,
    submission_format: a.submission_format ?? null,
    created_at: a.created_at.toISOString(),
    updated_at: a.updated_at.toISOString(),
  };
}

/** Map a raw assignment_submissions row to the portal view. */
export function mapSubmission(s: SubmissionRow): LmsSubmissionView {
  const files = Array.isArray(s.file_urls)
    ? (s.file_urls as unknown[]).map(String)
    : null;
  return {
    id: s.id,
    tenant_id: s.tenant_id,
    assignment_id: s.assignment_id,
    student_id: s.student_id,
    submission_text: s.submission_text,
    file_urls: files,
    submitted_at: s.submitted_at ? s.submitted_at.toISOString() : null,
    status: s.status,
    score: s.score == null ? null : Number(s.score),
    feedback: s.feedback,
    graded_by: s.graded_by,
    graded_at: s.graded_at ? s.graded_at.toISOString() : null,
    created_at: s.created_at.toISOString(),
    updated_at: s.updated_at.toISOString(),
  };
}
