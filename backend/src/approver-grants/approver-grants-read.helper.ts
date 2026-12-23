import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { GrantRecord } from '../auth/principal-grant.store';
import { approverOperation } from './approver-families';

export type ApproverClient = Pick<
  Prisma.TransactionClient,
  | 'access_grants'
  | 'access_grant_revocations'
  | 'profiles'
  | 'organizations'
  | 'user_roles'
>;
type DatabaseGrant = NonNullable<
  Awaited<ReturnType<ApproverClient['access_grants']['findFirst']>>
>;
export type SchoolGrant = GrantRecord & { organization_id: string };

/** No cast from nullable/platform/unknown database scope into school authority. */
export function schoolGrant(row: DatabaseGrant): SchoolGrant {
  if (
    !row.tenant_id ||
    !row.organization_id ||
    row.scope_kind !== 'SCHOOL' ||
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
    organization_id: row.organization_id,
    scope_kind: row.scope_kind,
    mfa_condition: row.mfa_condition,
    status: row.status,
  };
}

/** Explicit tenant AND leaf predicates, including the revocation anti-join:
 * a committed revocation counts whatever its revoked_at (FR-026).
 * At most 200 candidates; a capped lookup refuses rather than guessing empty.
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
  const rows = await client.access_grants.findMany({
    where: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      ...(input.family
        ? {
            role: null,
            delegable: false,
            operations: { equals: [approverOperation(input.family)] },
          }
        : {}),
      ...(input.personId ? { principal_id: input.personId } : {}),
      ...(input.includeScheduled ? {} : { effective_from: { lte: input.at } }),
      OR: [{ effective_to: null }, { effective_to: { gt: input.at } }],
    },
    orderBy: { id: 'asc' },
    take: 201,
  });
  if (rows.length > 200)
    throw new ConflictException({ code: 'APPROVER_LOOKUP_INCOMPLETE' });
  if (rows.length === 0) return [];
  const revoked = await client.access_grant_revocations.findMany({
    where: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      grant_id: { in: rows.map((row) => row.id) },
    },
    select: { grant_id: true },
    take: 201,
  });
  const excluded = new Set(revoked.map((row) => row.grant_id));
  return rows.filter((row) => !excluded.has(row.id)).map(schoolGrant);
}

/** Exact-school membership, not merely a profile in the same tenant. The row's
 * role label is never read: membership is not approval authority.
 */
export async function schoolMember(
  client: ApproverClient,
  tenantId: string,
  organizationId: string,
  personId: string,
) {
  return (
    (await client.user_roles.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        user_id: personId,
      },
      select: { id: true },
    })) !== null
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
  return (
    (await client.user_roles.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        user_id: { in: active.map((person) => person.id) },
      },
      select: { id: true },
    })) !== null
  );
}

export async function activePerson(
  client: ApproverClient,
  tenantId: string,
  personId: string,
) {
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
