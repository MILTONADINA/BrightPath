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

/** Deleting a guardian would end every link at once. */
export async function refuseLinkedGuardian(
  tx: Prisma.TransactionClient,
  guardianId: string,
  tenantId: string,
): Promise<void> {
  const link = await tx.student_guardians.findFirst({
    where: { guardian_id: guardianId, tenant_id: tenantId },
    select: { id: true },
  });
  if (link) throw guardianReviewRequired();
}
