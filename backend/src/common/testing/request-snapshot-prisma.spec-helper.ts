/**
 * Minimal Prisma double for the FR-014 per-request authorization snapshot
 * that RolesGuard builds (feature 05): an active profile and tenant, no MFA
 * requirement, no provider-session elevation, no revoked session and an
 * active public user. Specs pass their own `user_roles` (and any other model)
 * through `models`; nothing here grants a role.
 */
export function requestSnapshotPrisma(
  tenantId: string,
  models: Record<string, unknown>,
): Record<string, unknown> {
  return {
    profiles: {
      findUnique: () =>
        Promise.resolve({
          tenant_id: tenantId,
          organization_id: null,
          status: 'active',
          updated_at: null,
          must_change_password: false,
        }),
    },
    tenants: {
      findUnique: () =>
        Promise.resolve({
          status: 'active',
          is_active: true,
          subscription_status: 'active',
        }),
    },
    organizations: { findFirst: () => Promise.resolve(null) },
    // OWNER-IDENTITY-001: role grants read for the MFA population; none by default.
    access_grants: { findMany: () => Promise.resolve([]) },
    access_grant_revocations: { findMany: () => Promise.resolve([]) },
    tenant_security_settings: {
      findUnique: () => Promise.resolve({ require_mfa: false }),
    },
    user_sessions: {
      findMany: () => Promise.resolve([]),
      findFirst: () => Promise.resolve(null),
    },
    public_users: {
      findFirst: () =>
        Promise.resolve({
          status: 'active',
          deleted_at: null,
          tenant_id: tenantId,
        }),
    },
    $queryRaw: () => Promise.resolve([]),
    ...models,
  };
}
