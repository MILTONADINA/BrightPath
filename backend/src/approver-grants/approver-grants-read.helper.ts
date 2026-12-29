import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  canonicalPersonId,
  canonicalSchoolId,
  canonicalTenantId,
} from '../auth/canonical-ids.helper';
import type { GrantRecord } from '../auth/principal-grant.store';
import { SCHOOL_ROLES } from '../auth/role-grants/first-school-role.catalogue';
import { liveSchoolGrantRows } from '../auth/role-grants/school-capability-grants.helper';
import { approverOperation } from './approver-families';
import { allPresent, requirePresent } from './approver-grants-ids.helper';

export type ApproverClient = Pick<
  Prisma.TransactionClient,
  | 'access_grants'
  | 'access_grant_revocations'
  | 'platform_grant_revocations'
  | 'profiles'
  | 'organizations'
  | 'user_roles'
>;
type DatabaseGrant = NonNullable<
  Awaited<ReturnType<ApproverClient['access_grants']['findFirst']>>
>;
export type SchoolGrant = GrantRecord & { organization_id: string };

type ClosedColumns = Pick<
  GrantRecord,
  'tenant_id' | 'mfa_condition' | 'status'
> & { tenant_id: string };

/** The columns whose values the database types wider than a grant allows. */
function closedColumns(row: DatabaseGrant): DatabaseGrant & ClosedColumns {
  if (
    !row.tenant_id ||
    (row.mfa_condition !== 'NONE' && row.mfa_condition !== 'REQUIRED') ||
    (row.status !== 'ACTIVE' &&
      row.status !== 'REVOKED' &&
      row.status !== 'SUPERSEDED')
  ) {
    throw new ConflictException({ code: 'APPROVER_GRANT_INVALID' });
  }
  return {
    ...row,
    tenant_id: row.tenant_id,
    mfa_condition: row.mfa_condition,
    status: row.status,
  };
}

/** No cast from nullable/platform/unknown database scope into school authority. */
export function schoolGrant(row: DatabaseGrant): SchoolGrant {
  const grant = closedColumns(row);
  if (!grant.organization_id || grant.scope_kind !== 'SCHOOL')
    throw new ConflictException({ code: 'APPROVER_GRANT_INVALID' });
  return {
    ...grant,
    organization_id: grant.organization_id,
    scope_kind: grant.scope_kind,
  };
}

function tenantGrant(row: DatabaseGrant): GrantRecord {
  const grant = closedColumns(row);
  if (grant.organization_id !== null || grant.scope_kind !== 'TENANT')
    throw new ConflictException({ code: 'APPROVER_GRANT_INVALID' });
  return { ...grant, organization_id: null, scope_kind: grant.scope_kind };
}

const PAGE = 200;
/** The most unended rows one lookup answers from (INV-TRUTH-006). */
const LOOKUP_CEILING = 200;

/**
 * The matching rows that no revocation fact has ended, whatever its revoked_at
 * (FR-026). An ended row stays ACTIVE, so rows are read page by page and only
 * the others count against the cap of 200 (FR-036): past it the lookup refuses
 * rather than guessing empty.
 */
async function unrevoked(
  client: ApproverClient,
  where: Prisma.access_grantsWhereInput & { tenant_id: string },
  organizationId?: string,
): Promise<DatabaseGrant[]> {
  const live: DatabaseGrant[] = [];
  let after: string | undefined;
  for (;;) {
    const rows = await client.access_grants.findMany({
      where: after ? { ...where, id: { gt: after } } : where,
      orderBy: { id: 'asc' },
      take: PAGE,
    });
    if (rows.length === 0) return live;
    const revoked = await client.access_grant_revocations.findMany({
      where: {
        tenant_id: where.tenant_id,
        ...(organizationId ? { organization_id: organizationId } : {}),
        grant_id: { in: rows.map((row) => row.id) },
      },
      select: { grant_id: true },
      take: PAGE,
    });
    const excluded = new Set(revoked.map((row) => row.grant_id));
    live.push(...rows.filter((row) => !excluded.has(row.id)));
    if (live.length > LOOKUP_CEILING)
      throw new ConflictException({ code: 'APPROVER_LOOKUP_INCOMPLETE' });
    if (rows.length < PAGE) return live;
    after = rows[rows.length - 1].id;
  }
}

/** Explicit tenant AND leaf predicates, including the revocation anti-join.
 * An absent tenant or school refuses: the query would drop it.
 * Scheduled nominations count only for duplicate prevention, never permission.
 */
export async function nominations(
  client: ApproverClient,
  input: {
    tenantId: string;
    organizationId: string;
    family?: string;
    at: Date;
    personId?: string;
    includeScheduled?: boolean;
  },
): Promise<GrantRecord[]> {
  const where = {
    tenant_id: requirePresent(input.tenantId, canonicalTenantId),
    organization_id: requirePresent(input.organizationId, canonicalSchoolId),
    scope_kind: 'SCHOOL',
    status: 'ACTIVE',
    ...(input.family
      ? {
          role: null,
          delegable: false,
          operations: { equals: [approverOperation(input.family)] },
        }
      : {}),
    ...(input.personId === undefined
      ? {}
      : {
          principal_id: requirePresent(input.personId, canonicalPersonId),
        }),
    ...(input.includeScheduled ? {} : { effective_from: { lte: input.at } }),
    OR: [{ effective_to: null }, { effective_to: { gt: input.at } }],
  };
  return (await unrevoked(client, where, where.organization_id)).map(
    schoolGrant,
  );
}

/**
 * The person's tenant-wide grants, live or scheduled, withdrawn ones excluded:
 * a duty held across the tenant is held at this school too (FR-035).
 */
export async function tenantDuties(
  client: ApproverClient,
  tenantId: string,
  personId: string,
  at: Date,
): Promise<GrantRecord[]> {
  const rows = await unrevoked(client, {
    tenant_id: requirePresent(tenantId, canonicalTenantId),
    organization_id: null,
    scope_kind: 'TENANT',
    principal_id: requirePresent(personId, canonicalPersonId),
    status: 'ACTIVE',
    OR: [{ effective_to: null }, { effective_to: { gt: at } }],
  });
  return rows.map(tenantGrant);
}

/** FR-022 (PROVISIONAL, b1229): the families a grant-only member can be named
 * for. Every other family still needs the role row.
 */
const GRANT_MEMBER_FAMILIES: readonly string[] = [
  'tertiary_attendance_capability_grant',
  'tertiary_attendance_rule',
];

/** The family checked and the database time the check is made at (FR-026). */
export interface MembershipCheck {
  family: string;
  at: Date;
}

/** A current SCHOOL role grant at exactly this school. A nomination carries no
 * role, so it never counts.
 */
async function grantMember(
  client: ApproverClient,
  tenantId: string,
  organizationId: string,
  personId: string,
  { family, at }: MembershipCheck,
) {
  if (!GRANT_MEMBER_FAMILIES.includes(family)) return false;
  const read = await liveSchoolGrantRows(client, {
    tenantId,
    principalId: personId,
    roles: SCHOOL_ROLES,
    now: at,
  });
  return read.rows.some((row) => row.organizationId === organizationId);
}

/** Exact-school membership, not merely a profile in the same tenant. The row's
 * role label is never read: membership is not approval authority.
 */
export async function schoolMember(
  client: ApproverClient,
  tenantId: string,
  organizationId: string,
  personId: string,
  check: MembershipCheck,
) {
  if (!allPresent(tenantId, organizationId, personId)) return false;
  const row = await client.user_roles.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      user_id: personId,
    },
    select: { id: true },
  });
  return (
    row !== null ||
    (await grantMember(client, tenantId, organizationId, personId, check))
  );
}

/** Whether any of these nominees could still approve: an active person who is a
 * member of exactly this school (FR-027). The list is capped by nominations().
 */
export async function anyUsableNominee(
  client: ApproverClient,
  tenantId: string,
  organizationId: string,
  personIds: string[],
  check: MembershipCheck,
) {
  if (personIds.length === 0) return false;
  const active = await client.profiles.findMany({
    where: {
      id: { in: personIds },
      tenant_id: tenantId,
      archived_at: null,
      OR: [{ status: null }, { status: 'active' }],
    },
    select: { id: true },
    take: 200,
  });
  if (active.length === 0) return false;
  const row = await client.user_roles.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      user_id: { in: active.map((person) => person.id) },
    },
    select: { id: true },
  });
  if (row !== null) return true;
  for (const { id } of active)
    if (await grantMember(client, tenantId, organizationId, id, check))
      return true;
  return false;
}

export async function activePerson(
  client: ApproverClient,
  tenantId: string,
  personId: string,
) {
  if (!allPresent(tenantId, personId)) return false;
  return (
    (await client.profiles.findFirst({
      where: {
        id: personId,
        tenant_id: tenantId,
        archived_at: null,
        OR: [{ status: null }, { status: 'active' }],
      },
      select: { id: true },
    })) !== null
  );
}
