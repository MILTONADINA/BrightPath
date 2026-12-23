/**
 * Feature 30 FR-072: the one answer to "does person P hold capability C at
 * school S of tenant T at `now`". Grant store only; backend Prisma bypasses
 * RLS, so every condition is written here.
 *
 * Not the authority for a tenant owner, a platform operator or a per-record
 * right (assigned course, guardian relationship, record ownership). Duty
 * pairs are refused at issue; the caller refuses impersonation first.
 */
import type { Prisma } from '@prisma/client';
import { rolesHolding } from './first-school-role.catalogue';
import { afterId, readLiveGrantPages } from './live-grant-pages.helper';
import { isLiveOperatorProfile } from './role-grant.resolver';
import { activeLeafSchools } from './school-capability-grants.helper';

export type CapabilityHoldingClient = Pick<
  Prisma.TransactionClient,
  'access_grants' | 'access_grant_revocations' | 'profiles' | 'organizations'
>;

const PAGE = 200;

export async function holdsCapability(
  tenantId: string,
  organizationId: string,
  capability: string,
  principalId: string,
  now: Date,
  tx: CapabilityHoldingClient,
): Promise<boolean> {
  // An empty id must never widen a predicate.
  if (!tenantId || !organizationId || !capability || !principalId) return false;
  const profile = await tx.profiles.findFirst({
    where: { id: principalId, tenant_id: tenantId },
    select: { status: true, archived_at: true },
  });
  // The store's one liveness rule, not only for operators.
  if (!isLiveOperatorProfile(profile)) return false;
  const leaves = await activeLeafSchools(tx, tenantId, [organizationId]);
  if (!leaves.has(organizationId)) return false;
  const roles = rolesHolding(capability).filter(
    (role) => role !== 'platform_operator',
  );
  const { rows } = await readLiveGrantPages({
    cap: PAGE,
    readPage: (after) =>
      tx.access_grants.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          scope_kind: 'SCHOOL',
          principal_id: principalId,
          status: 'ACTIVE',
          effective_from: { lte: now },
          // The reader is given no second factor and no purpose.
          mfa_condition: 'NONE',
          purposes: { isEmpty: true },
          AND: [
            { OR: [{ effective_to: null }, { effective_to: { gt: now } }] },
            {
              OR: [
                { role: { in: roles } },
                { role: null, operations: { has: capability } },
              ],
            },
          ],
          ...afterId(after),
        },
        select: { id: true },
        orderBy: { id: 'asc' },
        take: PAGE,
      }),
    keepLive: async (page) => {
      if (page.length === 0) return page;
      const revoked = await tx.access_grant_revocations.findMany({
        where: {
          tenant_id: tenantId,
          grant_id: { in: page.map((row) => row.id) },
        },
        select: { grant_id: true },
        take: PAGE,
      });
      const gone = new Set(revoked.map((row) => row.grant_id));
      return page.filter((row) => !gone.has(row.id));
    },
  });
  // A read cut short can only hide a live row, so no row found answers no.
  return rows.length > 0;
}
