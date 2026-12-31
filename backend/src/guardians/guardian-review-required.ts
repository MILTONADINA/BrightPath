import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/** P3-34: one person never ends or narrows a guardian link. */
export const GUARDIAN_REVIEW_SENTENCE =
  'A guardian link is no longer ended or narrowed by one person. Open Guardian reviews to put it on hold at once; a second reviewer ends or lifts it.';

export const GUARDIAN_REVIEW_REFUSAL = {
  code: 'GUARDIAN_REVIEW_REQUIRED',
  message: GUARDIAN_REVIEW_SENTENCE,
};

export function guardianReviewRequired(): ConflictException {
  return new ConflictException(GUARDIAN_REVIEW_REFUSAL);
}

/**
 * Deleting a guardian would end every link at once, erase the subject of a case
 * or free the held person. A database trigger backs this up.
 */
export async function refuseLinkedGuardian(
  tx: Prisma.TransactionClient,
  guardianId: string,
  tenantId: string,
): Promise<void> {
  // The guardian row is locked first, so no writer adds a reference meanwhile.
  const [found] = await tx.$queryRaw<{ named?: boolean }[]>`
    WITH g AS (SELECT id, user_id FROM public.guardians
      WHERE tenant_id=${tenantId}::uuid AND id=${guardianId}::uuid FOR UPDATE)
    SELECT (
      EXISTS (SELECT 1 FROM public.guardian_link_cases c, g
        WHERE c.tenant_id=${tenantId}::uuid AND c.state IN ('proposed','held','ended')
          AND (c.party_id=g.id OR c.user_id=g.user_id))
      OR EXISTS (SELECT 1 FROM public.guardian_link_held_rows h, g
        WHERE h.tenant_id=${tenantId}::uuid AND h.guardian_id=g.id)
      OR EXISTS (SELECT 1 FROM public.learner_relationships r, g
        WHERE r.tenant_id=${tenantId}::uuid AND r.state IN ('active','narrowed','disputed')
          AND ((r.party_type='guardian' AND r.party_id=g.id)
            OR (r.party_type='principal' AND r.party_id=g.user_id)))
    ) AS named`;
  if (found?.named === true) throw guardianReviewRequired();
  const link = await tx.student_guardians.findFirst({
    where: { guardian_id: guardianId, tenant_id: tenantId },
    select: { id: true },
  });
  if (link) throw guardianReviewRequired();
}

export const GUARDIAN_HELD_SENTENCE =
  "This person's access to this learner is on hold or ended. Open Guardian reviews.";

/** The database fence's own error, from any write that would give access back. */
export const isGuardianFence = (error: unknown): boolean =>
  error instanceof Error && error.message.includes('GUARDIAN_LINK_HELD');

export const guardianHeld = () =>
  new ConflictException({
    code: 'GUARDIAN_LINK_HELD',
    message: GUARDIAN_HELD_SENTENCE,
  });

/** Says why a pickup waits, and names no held person. */
export const PICKUP_REVIEW_SENTENCE =
  'Suspended: a guardian review is open for this learner. A guardian reviewer must release this pickup authority.';

export const pickupUnderReview = () =>
  new ConflictException({
    code: 'PICKUP_UNDER_GUARDIAN_REVIEW',
    message: PICKUP_REVIEW_SENTENCE,
  });
