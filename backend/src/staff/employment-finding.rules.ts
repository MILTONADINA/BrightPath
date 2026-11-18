import { UnprocessableEntityException } from '@nestjs/common';

/** Outcomes a finding officer may record (feature-16 FR-009). */
export const EMPLOYMENT_FINDING_OUTCOMES = ['upheld', 'not_upheld'] as const;
export type EmploymentFindingOutcome =
  (typeof EMPLOYMENT_FINDING_OUTCOMES)[number];

/**
 * Effect-time conflict check (FR-020): the finding officer may not record a finding
 * about themselves or on a complaint they filed. Role labels never make this pass.
 */
export function assertFindingOfficerNotConflicted(input: {
  actorStaffId: string | null;
  subjectStaffId: string;
  complainantStaffId: string | null;
}): void {
  const actor = input.actorStaffId;
  if (
    actor !== null &&
    (actor === input.subjectStaffId || actor === input.complainantStaffId)
  ) {
    throw new UnprocessableEntityException({
      code: 'FINDING_OFFICER_CONFLICTED',
      message:
        'The finding officer has a conflict with this case and cannot record the finding',
    });
  }
}
