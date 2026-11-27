import { Prisma } from '@prisma/client';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';

/**
 * Feature 36 FR-003: ending a guardian-learner relationship narrows the
 * guardian's authority. Bump the guardian principal's generation inside the
 * same transaction as the unlink. A guardian with no sign-in identity has no
 * principal to bump.
 */
export async function bumpGuardianRelationshipEnd(
  tx: Prisma.TransactionClient,
  tenantId: string,
  guardianId: string,
): Promise<void> {
  const guardian = await tx.guardians.findFirst({
    where: { id: guardianId, tenant_id: tenantId },
    select: { user_id: true },
  });
  if (!guardian?.user_id) return;
  await bumpPrincipalAuthority(tx, {
    tenantId,
    principalId: guardian.user_id,
    reason: 'LEARNER_RELATIONSHIP',
    actorUserId: null,
  });
}
