import { Prisma } from '@prisma/client';
import { GradesUpdateAssessmentDto } from './dto/update-assessment.dto';

/**
 * Build the Prisma `data` payload for the grades/ assessment PATCH twin.
 *
 * Pure DTO -> column shaping ONLY: every field is spread conditionally so an
 * absent DTO key never writes a column (a PATCH must not null out fields the
 * client did not send). The guards (object-level authz, released/verified
 * edit-lock, FK tenant-scope, max-marks floor) stay in the service/guard layer
 * because they need the prisma client and the locked read.
 *
 * `classSectionId` is the value RESOLVED by assertAssessmentUpdatable (the
 * tenant-scoped FK check), not the raw `data.class_section_id` — but the key is
 * still gated on the DTO having sent `class_section_id`, so a request that
 * omits it leaves the existing section untouched.
 */
export function buildAssessmentUpdateData(
  data: GradesUpdateAssessmentDto,
  classSectionId: string | null | undefined,
  dueDate?: Date,
): Prisma.assessmentsUncheckedUpdateManyInput {
  return {
    ...(data.name && { name: data.name }),
    ...(data.type && { type: data.type }),
    ...(data.weight !== undefined && { weight: data.weight }),
    ...(data.max_marks !== undefined && { max_marks: data.max_marks }),
    ...(data.due_date && { due_date: dueDate }),
    // Keep workflow_status + is_published in lock-step with status (twin).
    ...(data.status && {
      status: data.status,
      workflow_status: data.status,
      is_published: ['published', 'verified', 'released'].includes(data.status),
    }),
    ...(data.subject_id && { subject_id: data.subject_id }),
    ...(data.class_section_id !== undefined && {
      class_section_id: classSectionId,
    }),
    ...(data.term_id && { term_id: data.term_id }),
    updated_at: new Date(),
  };
}
