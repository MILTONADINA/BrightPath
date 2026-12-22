import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { validateScope, type PolicyScope } from './policy-contract';

/** Call only after the owning operation authorizes the learner/resource scope.
 * New evaluations resolve an effective published fact; historical evaluations
 * retain their recorded fact id/revision, never silently look up latest.
 * A withdrawal/expiry is unavailable, not fallback to an earlier policy.
 */
export async function currentPublishedPolicy(
  tx: Prisma.TransactionClient,
  scope: PolicyScope,
  at: Date,
) {
  validateScope(scope);
  const fact = await tx.tertiary_policy_facts.findFirst({
    where: { ...scope, kind: { not: 'draft' }, effective_from: { lte: at } },
    orderBy: { revision: 'desc' },
  });
  if (!fact || fact.kind !== 'published' || fact.effective_to <= at) {
    throw new ConflictException({
      code: 'TERTIARY_POLICY_NOT_AVAILABLE',
      message:
        'Not available until the institution publishes an effective policy.',
    });
  }
  return fact;
}

/** Only an owning evaluation's exact publication may be reused after withdrawal. */
export async function boundPublishedPolicy(
  tx: Prisma.TransactionClient,
  scope: PolicyScope,
  publicationId: string,
) {
  validateScope(scope);
  const fact = await tx.tertiary_policy_facts.findFirst({
    where: { ...scope, id: publicationId, kind: 'published' },
  });
  if (!fact)
    throw new ConflictException({ code: 'TERTIARY_POLICY_NOT_AVAILABLE' });
  return fact;
}
