import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { RolesGuard, RoleScopedRequest } from '../auth/roles.guard';
import { OrganizationBillingReadController } from './organization-billing-read.controller';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';

describe('OrganizationTenantRootGuard', () => {
  const guard = new OrganizationTenantRootGuard();

  function context(organizationScope?: {
    tenantWide: boolean;
    organizationIds: string[];
  }): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({ organizationScope }),
      }),
    } as ExecutionContext;
  }

  it('rejects a school-scoped route-authorizing role on a tenant-root resource', () => {
    expect(() =>
      guard.canActivate(
        context({ tenantWide: false, organizationIds: ['school-a'] }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('fails closed when the preceding role guard supplied no scope', () => {
    expect(() => guard.canActivate(context())).toThrow(ForbiddenException);
  });

  it('preserves access for a tenant-wide route-authorizing role row', () => {
    expect(
      guard.canActivate(context({ tenantWide: true, organizationIds: [] })),
    ).toBe(true);
  });

  it('preserves billing access for a NULL-organization ORG_ADMIN row', async () => {
    const request = {
      user: { sub: 'org-admin-1', tenant_id: 'tenant-1' },
      headers: {},
      query: {},
      params: {},
      body: {},
    } as RoleScopedRequest;
    // FR-014: RolesGuard decides from one live authorization snapshot
    // (profile, tenant state, roles, security settings, session state).
    const prisma = {
      // SEC-005 / F5 reads the provider even without a session id. This actor
      // has neither a verified provider factor nor a session elevation.
      $queryRaw: jest.fn().mockResolvedValue([
        {
          factor_id: null,
          elevated_at: null,
          principal_epoch: null,
          has_verified_factor: false,
        },
      ]),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: 'tenant-1',
          organization_id: null,
          status: 'active',
          updated_at: new Date('2026-01-01T00:00:00Z'),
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
      tenant_security_settings: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      public_users: {
        findFirst: jest.fn().mockResolvedValue({
          status: 'active',
          deleted_at: null,
          tenant_id: 'tenant-1',
        }),
      },
      user_sessions: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          {
            role: 'org_admin',
            tenant_id: 'tenant-1',
            organization_id: null,
          },
        ]),
        findFirst: jest.fn(),
      },
      // The request snapshot reads role grants. Empty tables mean this row
      // is authorized only by the user_roles org_admin assignment above.
      access_grants: { findMany: jest.fn().mockResolvedValue([]) },
      access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
      organizations: {
        findMany: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      schools: { findMany: jest.fn() },
    } as unknown as PrismaService;
    const routeContext = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () =>
        OrganizationBillingReadController.prototype.listInvoices,
      getClass: () => OrganizationBillingReadController,
    } as ExecutionContext;

    await expect(
      new RolesGuard(new Reflector(), prisma).canActivate(routeContext),
    ).resolves.toBe(true);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(prisma.$queryRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining('FROM auth.mfa_factors f'),
        values: ['org-admin-1'],
      }),
    );
    expect(request.organizationScope).toEqual({
      tenantWide: true,
      organizationIds: [],
    });
    expect(guard.canActivate(routeContext)).toBe(true);
  });
});
