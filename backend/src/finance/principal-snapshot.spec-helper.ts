/**
 * Test-only: FR-014 (ADR-006) has RolesGuard decide from ONE per-request
 * authorization snapshot built from live principal state. These mocks answer
 * the reads `buildRequestAuthorizationSnapshot` makes for an active user in
 * an active tenant with no MFA requirement and no session revocation, so a
 * guard spec still exercises the real role-row decision. Role rows remain the
 * spec's own `user_roles` mock.
 */
export function livePrincipalSnapshotReads(tenantId: string) {
  return {
    profiles: {
      findUnique: jest.fn(async () => ({
        tenant_id: tenantId,
        organization_id: null,
        status: 'active',
        updated_at: new Date('2026-11-01T00:00:00Z'),
        must_change_password: false,
      })),
    },
    tenants: {
      findUnique: jest.fn(async () => ({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      })),
    },
    // OWNER-IDENTITY-001: role grants read for the MFA population; none by default.
    access_grants: { findMany: jest.fn(async () => []) },
    access_grant_revocations: { findMany: jest.fn(async () => []) },
    tenant_security_settings: {
      findUnique: jest.fn(async () => ({ require_mfa: false })),
    },
    user_mfa: { findFirst: jest.fn(async () => null) },
    user_sessions: {
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () => null),
    },
    public_users: {
      findFirst: jest.fn(async () => ({
        status: 'active',
        deleted_at: null,
        tenant_id: tenantId,
      })),
    },
  };
}
