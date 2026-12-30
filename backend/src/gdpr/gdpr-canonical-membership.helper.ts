import { createHash, randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { endNominations } from '../approver-grants/approver-grants-ending.helper';

type Grant = {
  id: string;
  organization_id: string | null;
  role: string | null;
  version: number;
};

/** What an erasure ends: A's active, unrevoked grants, scheduled ones included. */
const endableGrants = (userId: string, tenantId: string) => Prisma.sql`
  g.principal_id = ${userId}::uuid AND g.tenant_id = ${tenantId}::uuid
  AND g.status = 'ACTIVE'
  AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
    WHERE r.tenant_id = g.tenant_id AND r.grant_id = g.id)`;

/**
 * The school of each grant an erasure would end; null is a grant of tenant
 * scope, which names no school. A canonical grant has no user_roles row, so a
 * school reached only this way is found nowhere else.
 */
export async function erasedTenantGrantSchools(
  db: Pick<Prisma.TransactionClient, '$queryRaw'>,
  userId: string,
  tenantId: string,
): Promise<Array<string | null>> {
  const rows = await db.$queryRaw<
    Array<{ organization_id: string | null }>
  >(Prisma.sql`
    SELECT DISTINCT g.organization_id FROM public.access_grants g
    WHERE ${endableGrants(userId, tenantId)}
  `);
  return rows.map((row) => row.organization_id);
}

const erasureDigest = (tenantId: string, userId: string, grantId: string) =>
  createHash('sha256')
    .update(`gdpr_erasure|${tenantId}|${userId}|${grantId}`)
    .digest('hex');

/** End A's canonical memberships, including scheduled grants, without deleting history. */
export async function endErasedTenantGrants(
  tx: Prisma.TransactionClient,
  userId: string,
  tenantId: string,
  now: Date,
  actorUserId?: string,
): Promise<void> {
  // School-named nominations are append-only (feature-30 FR-025): ended first,
  // so the SELECT below no longer sees them. An erased person who is also the
  // actor is refused with APPROVER_SELF_NAMING while they hold one.
  if (actorUserId)
    await endNominations(tx, {
      tenantId,
      personId: userId,
      actorId: actorUserId,
      reason: 'gdpr_erasure',
      intent: (grant) => ({
        intentId: randomUUID(),
        digest: erasureDigest(tenantId, userId, grant.id),
      }),
    });
  let cursor: string | null = null;
  for (;;) {
    const rows: Grant[] = await tx.$queryRaw(Prisma.sql`
      SELECT g.id, g.organization_id, g.role, g.version
      FROM public.access_grants g
      WHERE ${endableGrants(userId, tenantId)}
        AND (${cursor}::uuid IS NULL OR g.id > ${cursor}::uuid)
      ORDER BY g.id LIMIT 100
    `);
    if (rows.length === 0) return;
    if (!actorUserId)
      throw new Error('Canonical erasure requires an authorized actor');
    for (const grant of rows) {
      const intentId = randomUUID();
      const digest = erasureDigest(tenantId, userId, grant.id);
      if (grant.role !== null) {
        if (!grant.organization_id)
          throw new Error('School grant scope is required');
        await tx.access_grant_revocations.create({
          data: {
            tenant_id: tenantId,
            organization_id: grant.organization_id,
            grant_id: grant.id,
            revoked_by: actorUserId,
            revoked_at: now,
            intent_id: intentId,
            request_digest: digest,
            reason: 'gdpr_erasure',
          },
        });
      } else {
        const changed = await tx.access_grants.updateMany({
          where: {
            id: grant.id,
            tenant_id: tenantId,
            principal_id: userId,
            version: grant.version,
            status: 'ACTIVE',
          },
          data: {
            status: 'REVOKED',
            effective_to: now,
            version: { increment: 1 },
            updated_at: now,
          },
        });
        if (changed.count !== 1)
          throw new Error('Canonical erasure grant changed');
      }
      await tx.access_grant_events.create({
        data: {
          tenant_id: tenantId,
          organization_id: grant.organization_id,
          grant_id: grant.id,
          kind: 'REVOKED',
          from_version: grant.version,
          to_version: grant.role === null ? grant.version + 1 : grant.version,
          effective_at: now,
          actor_id: actorUserId,
          intent_id: intentId,
          request_digest: digest,
          reason: 'gdpr_erasure',
        },
      });
    }
    cursor = rows[rows.length - 1].id;
  }
}

/** IDENTITY_LIFECYCLE cross-tenant read: never project this survivor into a tenant receipt. */
export async function canonicalErasureSurvivor(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  const rows = await tx.$queryRaw<
    Array<{ tenant_id: string | null; organization_id: string | null }>
  >(Prisma.sql`
    SELECT g.tenant_id, g.organization_id FROM public.access_grants g
    WHERE g.principal_id = ${userId}::uuid AND g.status = 'ACTIVE'
      AND g.effective_from <= statement_timestamp()
      AND (g.effective_to IS NULL OR g.effective_to > statement_timestamp())
      AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
        WHERE r.tenant_id = g.tenant_id AND r.grant_id = g.id)
      AND NOT EXISTS (SELECT 1 FROM public.platform_grant_revocations r WHERE r.grant_id = g.id)
      -- INV-AUTHZ-355: a platform row is no membership of a tenant's account.
      AND NOT (g.scope_kind = 'PLATFORM' AND EXISTS (SELECT 1 FROM public.profiles p
        WHERE p.id = g.principal_id AND p.tenant_id IS NOT NULL))
    ORDER BY g.id LIMIT 1
  `);
  return rows[0] ?? null;
}
