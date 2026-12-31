import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { feePolicyWriteScopeWhere } from './fee-policy-scope.helper';
import { lacksFrozenFrequency } from './fee-policy-publish.helper';

/** The published version of this draft's policy at this revision, if one is committed and in scope. */
export async function findFrozenVersion(
  db: Prisma.TransactionClient | PrismaService,
  id: string,
  revision: number,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
) {
  const draft = await db.fee_policy_versions.findFirst({
    where: { id, tenant_id: tenantId, ...feePolicyWriteScopeWhere(scope) },
    select: { policy_id: true },
  });
  if (!draft) return null;
  return db.fee_policy_versions.findFirst({
    where: {
      policy_id: draft.policy_id,
      tenant_id: tenantId,
      status: 'published',
      revision,
      ...feePolicyWriteScopeWhere(scope),
    },
  });
}

/**
 * features/feature-19 FR-016.b: the same publish request again (its response
 * was lost) is answered with the version it froze; anything else saw a stale
 * draft. A re-freeze took the next revision.
 */
export async function findRetriedVersion(
  db: Prisma.TransactionClient,
  request: { id: string; revision: number; userId: string },
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
) {
  for (const revision of [request.revision, request.revision + 1]) {
    const frozen = await findFrozenVersion(
      db,
      request.id,
      revision,
      scope,
      tenantId,
    );
    if (!frozen || lacksFrozenFrequency(frozen.lines)) continue;
    return frozen.published_by === request.userId ? frozen : null;
  }
  return null;
}
