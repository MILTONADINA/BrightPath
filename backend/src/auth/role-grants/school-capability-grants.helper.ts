import {
  type FirstSchoolRole,
  type RoleCapability,
  rolesHolding,
} from './first-school-role.catalogue';
import type { Prisma } from '@prisma/client';
import type { RoleGrantClient, RoleGrantRow } from './role-grant.resolver';

/**
 * OWNER-GRANT-001 rebinding of the list A modules (finance, attendance,
 * grades): "in which leaf schools of tenant T does principal P hold
 * capability C now, and through which role". Read from the grant store only
 * (access_grants + access_grant_revocations); a user_roles label never
 * answers it. Same current-grant rule as RoleGrantResolver: status ACTIVE,
 * effective_from <= now < effective_to, no revocation fact, SCHOOL scope with
 * the explicit tenant predicate (service_role bypasses RLS). The grant's
 * organization is re-checked at use time: it must still be an active,
 * unarchived leaf school (type 'school') of the same tenant, so a school that
 * was deactivated, archived, re-typed as a group or is foreign to the tenant
 * answers nothing even though its grant row is still ACTIVE.
 */
export interface SchoolCapabilityGrant {
  organizationId: string;
  role: FirstSchoolRole;
  capability: RoleCapability;
}

const SCHOOL_GRANT_MAX = 200;

export type SchoolCapabilityClient = RoleGrantClient &
  Pick<Prisma.TransactionClient, 'organizations'>;

/** The subset of `organizationIds` that are active leaf schools of the tenant. */
export async function activeLeafSchools(
  client: Pick<Prisma.TransactionClient, 'organizations'>,
  tenantId: string,
  organizationIds: readonly string[],
): Promise<Set<string>> {
  if (organizationIds.length === 0) return new Set();
  const orgs = await client.organizations.findMany({
    where: { id: { in: [...organizationIds] }, tenant_id: tenantId },
    select: { id: true, type: true, is_active: true, archived_at: true },
    take: organizationIds.length,
  });
  return new Set(
    orgs
      .filter(
        (o) => o.type === 'school' && o.is_active !== false && !o.archived_at,
      )
      .map((o) => o.id),
  );
}

export async function schoolCapabilityGrants(
  client: SchoolCapabilityClient,
  input: {
    tenantId: string;
    principalId: string;
    capabilities: readonly RoleCapability[];
    now?: Date;
  },
): Promise<SchoolCapabilityGrant[]> {
  const now = input.now ?? new Date();
  if (!input.tenantId || !input.principalId) return [];
  const rolesByCapability = new Map<RoleCapability, FirstSchoolRole[]>();
  for (const capability of input.capabilities) {
    const roles = rolesHolding(capability).filter(
      (r) => r !== 'platform_operator',
    );
    if (roles.length > 0) rolesByCapability.set(capability, roles);
  }
  const roles = [...new Set([...rolesByCapability.values()].flat())];
  if (roles.length === 0) return [];
  const rows = (await client.access_grants.findMany({
    where: {
      tenant_id: input.tenantId,
      scope_kind: 'SCHOOL',
      principal_id: input.principalId,
      role: { in: roles },
      status: 'ACTIVE',
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
    select: { id: true, organization_id: true, role: true },
    orderBy: { id: 'asc' },
    take: SCHOOL_GRANT_MAX,
  })) as Pick<RoleGrantRow, 'id' | 'organization_id' | 'role'>[];
  if (rows.length === 0) return [];
  const revoked = await client.access_grant_revocations.findMany({
    where: {
      tenant_id: input.tenantId,
      grant_id: { in: rows.map((r) => r.id) },
    },
    select: { grant_id: true },
    take: SCHOOL_GRANT_MAX,
  });
  const gone = new Set(revoked.map((r) => r.grant_id));
  const live = rows.filter((r) => !gone.has(r.id) && r.organization_id);
  const leaves = await activeLeafSchools(client, input.tenantId, [
    ...new Set(live.map((r) => r.organization_id as string)),
  ]);
  const out: SchoolCapabilityGrant[] = [];
  for (const row of live) {
    if (!row.organization_id || !leaves.has(row.organization_id)) continue;
    for (const [capability, holders] of rolesByCapability) {
      if (holders.includes(row.role as FirstSchoolRole)) {
        out.push({
          organizationId: row.organization_id,
          role: row.role as FirstSchoolRole,
          capability,
        });
      }
    }
  }
  return out;
}

/** The distinct leaf schools a grant list covers, in stable order. */
export function grantSchools(
  grants: readonly SchoolCapabilityGrant[],
): string[] {
  return [...new Set(grants.map((g) => g.organizationId))].sort();
}

/** The grants of one school only (a sibling school's grant never reaches it). */
export function grantsAt(
  grants: readonly SchoolCapabilityGrant[],
  organizationId: string,
): SchoolCapabilityGrant[] {
  return grants.filter((g) => g.organizationId === organizationId);
}
