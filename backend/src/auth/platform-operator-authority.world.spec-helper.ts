/**
 * TEST support for INV-AUTHZ-350: an in-memory store holding the five callers of
 * the platform-authority rule. Only role rows, grants and revocations differ
 * between them; the guards and readers under test are the real ones.
 */
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { table } from './role-grants/role-grants.spec-helper';

export const SCHOOL_TENANT = '0a000000-0000-4000-8000-00000000000a';
export const OTHER_TENANT = '0b000000-0000-4000-8000-00000000000b';

export const CALLER = Object.freeze({
  /** Tenant-less, `platform_admin` row, no grant at all. */
  noGrant: '10000000-0000-4000-8000-000000000001',
  /** Tenant-less, row, a grant that was revoked. */
  revoked: '10000000-0000-4000-8000-000000000002',
  /** Tenant-less, row, a grant whose window has ended. */
  expired: '10000000-0000-4000-8000-000000000003',
  /** A school user with a `platform_admin` row in their own tenant. */
  tenantRow: '10000000-0000-4000-8000-000000000004',
  /** Tenant-less, row and a live grant: the platform operator. */
  live: '10000000-0000-4000-8000-000000000005',
});
export type CallerName = keyof typeof CALLER;
export const REFUSED_CALLERS = [
  'noGrant',
  'revoked',
  'expired',
  'tenantRow',
] as const;

const PAST = new Date('2020-01-01T00:00:00.000Z');
const ENDED = new Date('2021-01-01T00:00:00.000Z');

const grant = (id: string, principal: string, effectiveTo: Date | null) => ({
  id,
  principal_id: principal,
  tenant_id: null,
  organization_id: null,
  scope_kind: 'PLATFORM',
  role: 'platform_operator',
  status: 'ACTIVE',
  effective_from: PAST,
  effective_to: effectiveTo,
});

export function platformAuthorityWorld() {
  const tenantOf = (id: string) =>
    id === CALLER.tenantRow ? SCHOOL_TENANT : null;
  const principals = Object.values(CALLER);
  const user_roles = table(
    principals.map((id) => ({
      id: `role-${id}`,
      user_id: id,
      tenant_id: tenantOf(id),
      organization_id: null,
      role: 'platform_admin',
    })),
    [],
  );
  const access_grants = table(
    [
      grant('grant-revoked', CALLER.revoked, null),
      grant('grant-expired', CALLER.expired, ENDED),
      grant('grant-live', CALLER.live, null),
    ],
    [],
  );
  const platform_grant_revocations = table(
    [{ id: 'revocation-1', grant_id: 'grant-revoked' }],
    [],
  );
  const profiles = table(
    principals.map((id) => ({
      id,
      tenant_id: tenantOf(id),
      organization_id: null,
      school_id: null,
      status: 'active',
      archived_at: null,
      updated_at: null,
      must_change_password: false,
    })),
    [],
  );
  const public_users = table(
    principals.map((id) => ({
      id,
      tenant_id: tenantOf(id),
      status: 'active',
      deleted_at: null,
    })),
    [],
  );
  const models = {
    user_roles,
    access_grants,
    platform_grant_revocations,
    profiles,
    public_users,
    access_grant_revocations: table([], []),
    tenants: table(
      [SCHOOL_TENANT, OTHER_TENANT].map((id) => ({
        id,
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      })),
      [],
    ),
    tenant_security_settings: table([], []),
    user_sessions: table([], []),
    organizations: table([], []),
    schools: table([], []),
    // Nobody here is the recorded owner of a tenant.
    tenant_owner_records: table([], []),
    // No provider elevation and no verified factor.
    $queryRaw: jest.fn(() => Promise.resolve([])),
  };
  return { ...models, prisma: asPrisma(models) };
}

export const requestOf = (caller: CallerName) => ({
  user: {
    sub: CALLER[caller],
    userId: CALLER[caller],
    sessionId: `session-${caller}`,
  },
  headers: {},
  params: {},
  query: {},
  body: {},
});
