import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { validateScope, type PolicyScope } from './policy-contract';

/** The publication in force at `at`, or null: never a draft, never a withdrawn
 * or expired one, and never an older one after either.
 */
async function publicationInForce(
  tx: Prisma.TransactionClient,
  scope: PolicyScope,
  at: Date,
) {
  validateScope(scope);
  const fact = await tx.tertiary_policy_facts.findFirst({
    where: { ...scope, kind: { not: 'draft' }, effective_from: { lte: at } },
    orderBy: { revision: 'desc' },
  });
  return fact && fact.kind === 'published' && fact.effective_to > at
    ? fact
    : null;
}

/** Matches no projection row: versions start at 1. */
export const NOT_PUBLISHED = -1;

type School = { tenant_id: string; organization_id: string };

/** The projection version a reader may use for a new evaluation. A projection
 * row recorded outside the publication ledger is never returned.
 */
export async function publishedVersion(
  tx: Prisma.TransactionClient,
  { tenant_id, organization_id }: School,
  family: PolicyScope['family'],
  at: Date,
  programmeKey = '',
): Promise<number> {
  const scope = {
    tenant_id,
    organization_id,
    family,
    programme_key: programmeKey,
  };
  const fact = await publicationInForce(tx, scope, at);
  return fact?.revision ?? NOT_PUBLISHED;
}

/** An in-flight evaluation keeps the version it recorded, also after it is
 * withdrawn, but only if that version really was published.
 */
export async function recordedPublishedVersion(
  tx: Prisma.TransactionClient,
  { tenant_id, organization_id }: School,
  family: PolicyScope['family'],
  version: number,
): Promise<number> {
  const fact = await tx.tertiary_policy_facts.findFirst({
    where: {
      tenant_id,
      organization_id,
      family,
      programme_key: '',
      revision: version,
      kind: 'published',
    },
  });
  return fact?.revision ?? NOT_PUBLISHED;
}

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
  const fact = await publicationInForce(tx, scope, at);
  if (!fact) {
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
