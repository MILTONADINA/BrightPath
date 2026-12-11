import { ExecutionContext } from '@nestjs/common';

export const SECURITY_TENANT = '11111111-1111-4111-8111-111111111111';
export const SECURITY_SCHOOL = '22222222-2222-4222-8222-222222222222';
export const SECURITY_USER = '33333333-3333-4333-8333-333333333333';

/** Only the provider authentication boundary is doubled; RolesGuard reads live fixtures. */
export const securityRouteAuthentication = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<{
      user?: { sub: string; tenant_id: string };
    }>();
    req.user = { sub: SECURITY_USER, tenant_id: SECURITY_TENANT };
    return true;
  },
};

export function securityRoutePrisma() {
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({
        tenant_id: SECURITY_TENANT,
        organization_id: SECURITY_SCHOOL,
        status: 'active',
        updated_at: new Date(0),
        must_change_password: false,
      }),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      }),
    },
    public_users: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'active',
        deleted_at: null,
        tenant_id: SECURITY_TENANT,
      }),
    },
    tenant_security_settings: { findUnique: jest.fn().mockResolvedValue(null) },
    user_sessions: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    user_roles: {
      findMany: jest.fn().mockResolvedValue([
        {
          role: 'school_admin',
          tenant_id: SECURITY_TENANT,
          organization_id: SECURITY_SCHOOL,
        },
      ]),
    },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: SECURITY_SCHOOL }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    schools: { findMany: jest.fn().mockResolvedValue([]) },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    platform_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn().mockResolvedValue([
      {
        factor_id: null,
        elevated_at: null,
        principal_epoch: null,
        has_verified_factor: false,
      },
    ]),
  };
}
