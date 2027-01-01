import { type Prisma } from '@prisma/client';
import { type GrantRecord } from '../principal-grant.store';
import { assertMaterializationWithinLimit } from '../../common/materialization-limit.helper';

const PAGE = 200;

/** What the held-grant read touches; a grant write path need hold no more. */
export type HeldGrantClient = Pick<
  Prisma.TransactionClient,
  'access_grants' | 'access_grant_revocations' | '$executeRaw'
>;

export interface HeldGrantQuery {
  tenantId: string;
  principalId: string;
  /** The school the new grant applies at; null (tenant-wide) reads every school. */
  organizationId: string | null;
  at: Date;
}

/**
 * Everything the person holds that a duty rule must be checked against (feature
 * 82 FR-019): not ended (scheduled grants count), without a revocation fact,
 * and complete. It takes a transaction lock on the person first, so two checks
 * for one person cannot both read before either writes.
 */
export async function readHeldGrants(
  client: HeldGrantClient,
  { tenantId, principalId, organizationId, at }: HeldGrantQuery,
): Promise<GrantRecord[]> {
  // Lower-cased: a uuid spelled either way is one person and takes one lock.
  const key = `access-duty:${tenantId}:${principalId}`.toLowerCase();
  await client.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  const where: Prisma.access_grantsWhereInput = {
    tenant_id: tenantId,
    principal_id: principalId,
    status: 'ACTIVE',
    AND: [{ OR: [{ effective_to: null }, { effective_to: { gt: at } }] }],
  };
  if (organizationId) {
    where.OR = [
      { scope_kind: 'TENANT', organization_id: null },
      { scope_kind: 'SCHOOL', organization_id: organizationId },
    ];
  }
  const held: GrantRecord[] = [];
  let after: string | undefined;
  for (;;) {
    const rows = (await client.access_grants.findMany({
      where: after ? { ...where, id: { gt: after } } : where,
      orderBy: { id: 'asc' },
      take: PAGE,
    })) as GrantRecord[];
    assertMaterializationWithinLimit(held.length, rows.length, 'Held grants');
    held.push(...(await unrevoked(client, tenantId, rows)));
    if (rows.length < PAGE) return held;
    after = rows[rows.length - 1].id;
  }
}

/** A role grant is revoked by a fact row; its grant row stays ACTIVE. */
async function unrevoked(
  client: HeldGrantClient,
  tenantId: string,
  rows: GrantRecord[],
): Promise<GrantRecord[]> {
  if (rows.length === 0) return rows;
  const revoked = await client.access_grant_revocations.findMany({
    where: { tenant_id: tenantId, grant_id: { in: rows.map((r) => r.id) } },
    select: { grant_id: true },
    take: PAGE,
  });
  const gone = new Set(revoked.map((r) => r.grant_id));
  return rows.filter((r) => !gone.has(r.id));
}
