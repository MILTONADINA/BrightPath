import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard, type RoleScopedRequest } from './roles.guard';
import { APP_ROLES } from './app-roles';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';

/**
 * INV-TENANCY-002 — organization scope is not tenant scope.
 *
 * RolesGuard is the ONE authorization read every @Roles() route goes through.
 * It used to `select { role, tenant_id }` with `distinct: ['role']`, which
 * collapsed a school-A row and a school-B row into one row and destroyed the
 * school the capability came from before any handler could see it.
 */
const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';

describe('RolesGuard organization scope (INV-TENANCY-002)', () => {
  const prisma = {
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    organizations: { findMany: jest.fn() },
  };
  const reflector = {
    get: jest.fn(),
    getAllAndOverride: jest.fn((key: string) =>
      key === SKIP_ROLES_KEY ? undefined : [APP_ROLES.PRINCIPAL],
    ),
  } as unknown as Reflector;

  const guard = new RolesGuard(reflector, prisma as never);

  const contextFor = (
    request: Partial<RoleScopedRequest>,
  ): { ctx: ExecutionContext; request: RoleScopedRequest } => {
    const built = {
      user: { sub: 'user-1', tenant_id: 'tenant-1' },
      headers: {},
      query: {},
      params: {},
      body: {},
      ...request,
    } as RoleScopedRequest;
    return {
      request: built,
      ctx: {
        switchToHttp: () => ({ getRequest: () => built }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as unknown as ExecutionContext,
    };
  };

  beforeEach(() => {
    prisma.user_roles.findMany.mockReset();
    prisma.user_roles.findFirst.mockReset();
    prisma.organizations.findMany.mockReset().mockResolvedValue([]);
  });

  it('reads the school each capability comes from and keeps the pairing', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);

    const { ctx, request } = contextFor({});
    await expect(guard.canActivate(ctx)).resolves.toBe(true);

    const query = prisma.user_roles.findMany.mock.calls[0][0];
    // The organization MUST be selected: without it every downstream consumer
    // can only compare tenant_id.
    expect(query.select).toEqual(
      expect.objectContaining({ organization_id: true }),
    );
    // distinct on role ALONE collapses a school-A row and a school-B row.
    expect(query.distinct).toEqual(['role', 'organization_id']);
    expect(request.roleRows).toEqual([
      { role: 'principal', organization_id: SCHOOL_A },
    ]);
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_A],
    });
  });

  it('REFUSES a school-scoped caller that names another school of the tenant', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);
    prisma.organizations.findMany.mockResolvedValue([{ id: SCHOOL_B }]);

    const { ctx } = contextFor({ query: { organization_id: SCHOOL_B } });

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.organizations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [SCHOOL_B] }, tenant_id: 'tenant-1' },
      }),
    );
  });

  it('admits a school-scoped caller naming their OWN school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);

    const { ctx } = contextFor({ body: { schoolId: SCHOOL_A } });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    // No organization lookup is needed when the named school is already held.
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();
  });

  it('leaves a tenant-wide caller (organization_id NULL) untouched', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: null },
    ]);

    const { ctx, request } = contextFor({ query: { schoolId: SCHOOL_B } });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.organizationScope).toEqual({
      tenantWide: true,
      organizationIds: [],
    });
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();
  });

  it('ignores a schoolId that is not an organization of this tenant', async () => {
    // The portal falls back to `profile.school_id || profile.tenant_id`, so the
    // tenant id itself arrives as `schoolId`. That is not a claim on a school.
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);
    prisma.organizations.findMany.mockResolvedValue([]);

    const { ctx } = contextFor({
      query: { schoolId: '33333333-3333-4333-8333-333333333333' },
    });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('ignores a non-UUID scope value instead of querying with it', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);

    const { ctx } = contextFor({ query: { schoolId: 'not-a-uuid' } });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();
  });
});
