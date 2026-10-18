import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';

/** Expand migration required by the assignment type/term API contract. */
export const LMS_ASSIGNMENT_METADATA_MIGRATION =
  '20260825131500_add_lms_assignment_type_term.sql';

/**
 * Scalars returned by assignment routes once the expand migration is live.
 * Keeping the projection explicit prevents an unrelated desired-only column
 * from entering the SQL unnoticed. Calls using this projection must run
 * through `requireAssignmentMetadataSchema` so a pre-expand deployment fails
 * closed with an actionable 503 instead of leaking Prisma P2022.
 */
export const LMS_ASSIGNMENT_METADATA_SELECT = {
  id: true,
  tenant_id: true,
  course_id: true,
  course_offering_id: true,
  subject_id: true,
  class_id: true,
  assignment_type: true,
  term_id: true,
  title: true,
  description: true,
  instructions: true,
  max_score: true,
  due_date: true,
  allow_late_submission: true,
  late_penalty_percent: true,
  created_by: true,
  is_published: true,
  created_at: true,
  updated_at: true,
} satisfies Prisma.lms_assignmentsSelect;

/** Applied-schema projection for assignment consumers that do not use metadata. */
export const LMS_ASSIGNMENT_PENDING_OMIT = {
  assignment_type: true,
  term_id: true,
} as const;

export function requireAssignmentMetadataSchema<T>(
  run: () => Promise<T>,
): Promise<T> {
  return requireAppliedSchema(
    'Assignment type and term persistence',
    LMS_ASSIGNMENT_METADATA_MIGRATION,
    run,
  );
}
