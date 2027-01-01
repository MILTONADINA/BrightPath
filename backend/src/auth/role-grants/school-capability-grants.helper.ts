import {
  type FirstSchoolRole,
  type RoleCapability,
  rolesHolding,
} from './first-school-role.catalogue';
import type { Prisma } from '@prisma/client';
import type { RoleGrantClient } from './role-grant.resolver';
import { afterId, readLiveGrantPages } from './live-grant-pages.helper';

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
  readonly requiresFactor?: boolean;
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

/** One live SCHOOL grant row at an active leaf school (no capability expansion). */
export interface LiveSchoolGrantRow {
  readonly requiresFactor?: boolean;
  readonly organizationId: string;
  readonly role: FirstSchoolRole;
}

/**
 * The result of ONE current-grant read for a set of roles. `complete` is
 * false when the row cap was reached, so a narrower role set could see rows
 * this read did not return; such a read is never reused.
 */
export interface SchoolGrantRead {
  readonly roles: readonly FirstSchoolRole[];
  readonly rows: readonly LiveSchoolGrantRow[];
  readonly complete: boolean;
}

function capabilityHolders(
  capabilities: readonly RoleCapability[],
): Map<RoleCapability, FirstSchoolRole[]> {
  const rolesByCapability = new Map<RoleCapability, FirstSchoolRole[]>();
  for (const capability of capabilities) {
    const roles = rolesHolding(capability).filter(
      (r) => r !== 'platform_operator',
    );
    if (roles.length > 0) rolesByCapability.set(capability, roles);
  }
  return rolesByCapability;
}

function holderRoles(
  rolesByCapability: Map<RoleCapability, FirstSchoolRole[]>,
): FirstSchoolRole[] {
  return [...new Set([...rolesByCapability.values()].flat())];
}

/** The current-grant read itself: grants, revocation facts, leaf schools. */
export async function liveSchoolGrantRows(
  client: SchoolCapabilityClient,
  input: {
    tenantId: string;
    principalId: string;
    roles: readonly FirstSchoolRole[];
    now?: Date;
  },
): Promise<SchoolGrantRead> {
  const now = input.now ?? new Date();
  const empty = { roles: [...input.roles], rows: [], complete: true };
  if (!input.tenantId || !input.principalId || input.roles.length === 0)
    return empty;
  const read = await readLiveGrantPages({
    cap: SCHOOL_GRANT_MAX,
    readPage: async (after) =>
      client.access_grants.findMany({
        where: {
          tenant_id: input.tenantId,
          scope_kind: 'SCHOOL',
          principal_id: input.principalId,
          role: { in: [...input.roles] },
          status: 'ACTIVE',
          effective_from: { lte: now },
          OR: [{ effective_to: null }, { effective_to: { gt: now } }],
          ...afterId(after),
        },
        select: {
          id: true,
          organization_id: true,
          role: true,
          mfa_condition: true,
        },
        orderBy: { id: 'asc' },
        take: SCHOOL_GRANT_MAX,
      }),
    keepLive: async (page) => {
      if (page.length === 0) return page;
      const revoked = await client.access_grant_revocations.findMany({
        where: {
          tenant_id: input.tenantId,
          grant_id: { in: page.map((r) => r.id) },
        },
        select: { grant_id: true },
        take: SCHOOL_GRANT_MAX,
      });
      const gone = new Set(revoked.map((r) => r.grant_id));
      return page.filter((r) => !gone.has(r.id) && r.organization_id);
    },
  });
  if (read.rows.length === 0) return { ...empty, complete: read.complete };
  const live = read.rows;
  const leaves = await activeLeafSchools(client, input.tenantId, [
    ...new Set(live.map((r) => r.organization_id as string)),
  ]);
  return {
    roles: [...input.roles],
    rows: live
      .filter((r) => !!r.organization_id && leaves.has(r.organization_id))
      .map((r) => ({
        organizationId: r.organization_id as string,
        role: r.role as FirstSchoolRole,
        ...(r.mfa_condition !== 'NONE' && { requiresFactor: true }),
      })),
    complete: read.complete,
  };
}

function expandGrants(
  rows: readonly LiveSchoolGrantRow[],
  rolesByCapability: Map<RoleCapability, FirstSchoolRole[]>,
): SchoolCapabilityGrant[] {
  const out: SchoolCapabilityGrant[] = [];
  for (const row of rows) {
    for (const [capability, holders] of rolesByCapability) {
      if (holders.includes(row.role)) {
        out.push({
          organizationId: row.organizationId,
          role: row.role,
          ...(row.requiresFactor && { requiresFactor: true }),
          capability,
        });
      }
    }
  }
  return out;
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
  if (!input.tenantId || !input.principalId) return [];
  const rolesByCapability = capabilityHolders(input.capabilities);
  const roles = holderRoles(rolesByCapability);
  if (roles.length === 0) return [];
  const read = await liveSchoolGrantRows(client, { ...input, roles });
  // The answer carries no completeness flag and its callers decide sets from
  // it ("exactly one leaf", the request organization scope): a read that hit
  // its row cap (revocations are filtered after the cap) answers no grant.
  if (!read.complete) return [];
  return expandGrants(read.rows, rolesByCapability);
}

/**
 * INV-SCALE-001 request-scoped reuse: the grants `schoolCapabilityGrants`
 * would answer for `capabilities`, derived from an earlier read of the SAME
 * principal and tenant in the SAME request. Null (read live instead) unless
 * that read was complete and covered every role holding a capability.
 */
export function schoolCapabilityGrantsFrom(
  read: SchoolGrantRead,
  capabilities: readonly RoleCapability[],
): SchoolCapabilityGrant[] | null {
  const rolesByCapability = capabilityHolders(capabilities);
  const roles = holderRoles(rolesByCapability);
  if (!read.complete || !roles.every((r) => read.roles.includes(r)))
    return null;
  return expandGrants(
    read.rows.filter((r) => roles.includes(r.role)),
    rolesByCapability,
  );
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
