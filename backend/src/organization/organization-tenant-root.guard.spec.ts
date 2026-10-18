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
    const prisma = {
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
      organizations: { findMany: jest.fn() },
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
    expect(request.organizationScope).toEqual({
      tenantWide: true,
      organizationIds: [],
    });
    expect(guard.canActivate(routeContext)).toBe(true);
  });
});
