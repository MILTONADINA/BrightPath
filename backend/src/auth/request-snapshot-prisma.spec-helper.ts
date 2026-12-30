/**
 * Test-only Prisma reads behind the FR-014 per-request authorization snapshot
 * (request-authorization-snapshot.helper.ts). Since FR-014 every guard after
 * authentication decides on ONE snapshot built from live reads of profiles,
 * tenants, user_roles, tenant_security_settings, the US-05.4 session
 * elevation ($queryRaw over auth_mfa_elevations), user_sessions (revocation),
 * organizations (leaf school) and public_users. Guard specs written before
 * FR-014 mocked only user_roles; they spread these reads into their Prisma
 * mock so the guard reaches the decision they assert instead of failing
 * closed with 503 on a missing model.
 *
 * Defaults describe a live principal: an active profile in an active tenant,
 * no MFA requirement, no elevation and no revoked session. Every field can be
 * overridden by the spec.
 */
export interface SnapshotWorld {
  tenantId?: string | null;
  organizationId?: string | null;
  profileStatus?: string;
  mustChangePassword?: boolean;
  /** `null` = no profile row. */
  profile?: Record<string, unknown> | null;
  tenant?: Record<string, unknown> | null;
  requireMfa?: boolean;
  /** Rows of `auth_mfa_elevations` returned by the raw elevation read. */
  elevations?: unknown[];
  /** The provider holds a VERIFIED second factor for the principal (auth.mfa_factors read). */
  verifiedFactor?: boolean;
  sessions?: Array<{
    session_token: string;
    is_active: boolean;
    ended_at: Date | null;
  }>;
  /** Live user_roles rows of the principal. */
  roles?: Array<{
    role: string;
    tenant_id: string | null;
    organization_id: string | null;
  }>;
}

export function requestSnapshotReads(world: SnapshotWorld = {}) {
  const tenantId = world.tenantId === undefined ? 'tenant-1' : world.tenantId;
  const profile =
    world.profile === undefined
      ? {
          tenant_id: tenantId,
          organization_id: world.organizationId ?? null,
          status: world.profileStatus ?? 'active',
          updated_at: new Date('2026-01-01T00:00:00Z'),
          must_change_password: world.mustChangePassword === true,
        }
      : world.profile;
  const tenant =
    world.tenant === undefined
      ? { status: 'active', is_active: true, subscription_status: 'active' }
      : world.tenant;
  return {
    profiles: { findUnique: jest.fn().mockResolvedValue(profile) },
    user_roles: {
      findMany: jest.fn().mockResolvedValue(world.roles ?? []),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue(tenant),
      findFirst: jest.fn().mockResolvedValue(tenant),
    },
    // OWNER-IDENTITY-001: role grants read for the MFA population; none by default.
    access_grants: { findMany: jest.fn(() => Promise.resolve([])) },
    access_grant_revocations: { findMany: jest.fn(() => Promise.resolve([])) },
    tenant_security_settings: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ require_mfa: world.requireMfa === true }),
    },
    user_sessions: {
      findMany: jest.fn().mockResolvedValue(world.sessions ?? []),
    },
    organizations: {
      findFirst: jest.fn((args: { where?: { id?: string } }) =>
        Promise.resolve(
          args?.where?.id
            ? { id: args.where.id, type: 'school', is_active: true }
            : null,
        ),
      ),
      // The grant-store leaf read (activeLeafSchools): every named id is an
      // active leaf school, as findFirst above answers.
      findMany: jest.fn((args: { where?: { id?: { in?: string[] } } }) =>
        Promise.resolve(
          (args?.where?.id?.in ?? []).map((id) => ({
            id,
            type: 'school',
            is_active: true,
            archived_at: null,
          })),
        ),
      ),
    },
    public_users: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'active',
        deleted_at: null,
        tenant_id: tenantId,
      }),
    },
    // ONE raw read answers the provider-owned elevation AND (SEC-005 / F5)
    // whether the provider holds a verified factor (loadSessionAssurance).
    $queryRaw: jest.fn(() => {
      const elevation = (world.elevations?.[0] ?? {}) as Record<
        string,
        unknown
      >;
      return Promise.resolve([
        { ...elevation, has_verified_factor: world.verifiedFactor === true },
      ]);
    }),
  };
}
