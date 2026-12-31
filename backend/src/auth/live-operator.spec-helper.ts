/**
 * TEST support (INV-AUTHZ-350): the store reads that make a principal a live
 * platform operator, for specs whose subject is a real operator. The role row
 * stays the spec's own; these add the tenant-less profile and the live
 * PLATFORM grant the rule also needs. Every other grant read answers empty.
 */
const grantOf = (principal: string) => ({
  id: `operator-grant-${principal}`,
  principal_id: principal,
  tenant_id: null,
  organization_id: null,
  scope_kind: 'PLATFORM',
  role: 'platform_operator',
  status: 'ACTIVE',
  effective_from: new Date(0),
  effective_to: null,
});

/** `access_grants` and `platform_grant_revocations` for these operators. */
export function liveOperatorGrantReads(...principals: string[]) {
  return {
    access_grants: {
      findMany: jest.fn(
        ({ where }: { where: { role?: unknown; principal_id?: string } }) =>
          Promise.resolve(
            where.role === 'platform_operator' &&
              principals.includes(where.principal_id ?? '')
              ? [grantOf(where.principal_id as string)]
              : [],
          ),
      ),
    },
    platform_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

const profileOf = (id: string) => ({
  id,
  tenant_id: null,
  organization_id: null,
  status: 'active',
  archived_at: null,
  updated_at: null,
  must_change_password: false,
});

/** A `profiles` delegate where every id is a tenant-less, active account. */
export function tenantlessProfileReads() {
  return {
    findUnique: jest.fn(({ where }: { where: { id: string } }) =>
      Promise.resolve(profileOf(where.id)),
    ),
    findMany: jest.fn(({ where }: { where: { id: { in: string[] } } }) =>
      Promise.resolve(where.id.in.map(profileOf)),
    ),
  };
}

/** Everything a store double needs to answer for these live operators. */
export function liveOperatorReads(...principals: string[]) {
  return {
    ...liveOperatorGrantReads(...principals),
    profiles: tenantlessProfileReads(),
  };
}
