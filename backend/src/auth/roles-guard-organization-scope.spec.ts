import { ExecutionContext, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard, type RoleScopedRequest } from './roles.guard';
import { APP_ROLES } from './app-roles';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';
import { RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY } from './relationship-authorized-organization.decorator';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';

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
  // FR-014: the guard decides on the per-request snapshot of a live tenant-1 principal.
  const reads = requestSnapshotReads();
  const prisma = {
    ...reads,
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    organizations: { ...reads.organizations, findMany: jest.fn() },
    schools: { findMany: jest.fn() },
  };
  const reflector = {
    get: jest.fn(),
    getAllAndOverride: jest.fn((key: string) => {
      if (
        key === SKIP_ROLES_KEY ||
        key === RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY
      ) {
        return undefined;
      }
      return [APP_ROLES.PRINCIPAL];
    }),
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
    prisma.schools.findMany.mockReset().mockResolvedValue([]);
    (reflector.getAllAndOverride as jest.Mock).mockImplementation(
      (key: string) => {
        if (
          key === SKIP_ROLES_KEY ||
          key === RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY
        ) {
          return undefined;
        }
        return [APP_ROLES.PRINCIPAL];
      },
    );
  });

  const requireRoles = (
    ...roles: (typeof APP_ROLES)[keyof typeof APP_ROLES][]
  ) => {
    (reflector.getAllAndOverride as jest.Mock).mockImplementation(
      (key: string) => {
        if (
          key === SKIP_ROLES_KEY ||
          key === RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY
        ) {
          return undefined;
        }
        return roles;
      },
    );
  };

  it('defers only an explicitly relationship-authorized route parameter', async () => {
    requireRoles(APP_ROLES.PARENT);
    (reflector.getAllAndOverride as jest.Mock).mockImplementation(
      (key: string) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        if (key === RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY) {
          return ['organizationId'];
        }
        return [APP_ROLES.PARENT];
      },
    );
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'parent', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);
    prisma.organizations.findMany.mockResolvedValue([{ id: SCHOOL_B }]);

    const relationshipTarget = contextFor({
      params: { organizationId: SCHOOL_B },
    });
    await expect(guard.canActivate(relationshipTarget.ctx)).resolves.toBe(true);

    const unrelatedTarget = contextFor({
      params: { organizationId: SCHOOL_B },
      query: { organization_id: SCHOOL_B },
    });
    await expect(guard.canActivate(unrelatedTarget.ctx)).rejects.toBeInstanceOf(
      NotFoundException,
    );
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
      NotFoundException,
    );
    expect(prisma.organizations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [SCHOOL_B] }, tenant_id: 'tenant-1' },
      }),
    );
  });

  it('admits a school-scoped caller naming their OWN school', async () => {
    prisma.organizations.findMany.mockResolvedValue([{ id: SCHOOL_A }]);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);

    const { ctx } = contextFor({ body: { schoolId: SCHOOL_A } });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    // SEC-117: a held school still requires independent tenant ownership.
    expect(prisma.organizations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [SCHOOL_A] }, tenant_id: 'tenant-1' },
      }),
    );
  });

  it('leaves a tenant-wide caller (organization_id NULL) untouched', async () => {
    prisma.organizations.findMany.mockResolvedValue([{ id: SCHOOL_B }]);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: null },
    ]);

    const { ctx, request } = contextFor({ query: { schoolId: SCHOOL_B } });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.organizationScope).toEqual({
      tenantWide: true,
      organizationIds: [],
    });
    expect(prisma.organizations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [SCHOOL_B] }, tenant_id: 'tenant-1' },
      }),
    );
  });

  it('refuses an unresolved schoolId with the same opaque not-found', async () => {
    // A school alias must resolve in this tenant; an unresolved UUID cannot
    // fall through as an unscoped read (SEC-069 / INV-TENANCY-081).
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);
    prisma.organizations.findMany.mockResolvedValue([]);

    const { ctx } = contextFor({
      query: { schoolId: '33333333-3333-4333-8333-333333333333' },
    });

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('maps a legacy schools.id to its organization before authorizing', async () => {
    const SCHOOL_ROW_ID = '44444444-4444-4444-8444-444444444444';
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);
    prisma.schools.findMany.mockResolvedValue([
      { id: SCHOOL_ROW_ID, organization_id: SCHOOL_B },
    ]);

    const { ctx } = contextFor({ params: { schoolId: SCHOOL_ROW_ID } });
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('recognizes :orgId and denies a sibling organization', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);
    prisma.organizations.findMany.mockResolvedValue([{ id: SCHOOL_B }]);

    const { ctx } = contextFor({ params: { orgId: SCHOOL_B } });
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('fails closed when a same-tenant schools row has no organization', async () => {
    const SCHOOL_ROW_ID = '55555555-5555-4555-8555-555555555555';
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);
    prisma.schools.findMany.mockResolvedValue([
      { id: SCHOOL_ROW_ID, organization_id: null },
    ]);

    const { ctx } = contextFor({ params: { schoolId: SCHOOL_ROW_ID } });
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('ignores a non-UUID scope value instead of querying with it', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);

    const { ctx } = contextFor({ query: { schoolId: 'not-a-uuid' } });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();
  });

  it('scopes a TEACHER route to the teacher row, not an ADMIN row in another school', async () => {
    prisma.organizations.findMany.mockResolvedValue([{ id: SCHOOL_B }]);
    requireRoles(APP_ROLES.TEACHER);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
      { role: 'teacher', tenant_id: 'tenant-1', organization_id: SCHOOL_B },
    ]);

    const own = contextFor({ query: { organization_id: SCHOOL_B } });
    await expect(guard.canActivate(own.ctx)).resolves.toBe(true);
    expect(own.request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_B],
    });

    prisma.organizations.findMany.mockResolvedValue([{ id: SCHOOL_A }]);
    const other = contextFor({ query: { organization_id: SCHOOL_A } });
    await expect(guard.canActivate(other.ctx)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('combines the organizations of every row that authorizes a multi-role route', async () => {
    requireRoles(APP_ROLES.ADMIN, APP_ROLES.TEACHER);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
      { role: 'teacher', tenant_id: 'tenant-1', organization_id: SCHOOL_B },
    ]);

    for (const organizationId of [SCHOOL_A, SCHOOL_B]) {
      prisma.organizations.findMany.mockResolvedValue([{ id: organizationId }]);
      const { ctx } = contextFor({
        query: { organization_id: organizationId },
      });
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    }
    expect(prisma.organizations.findMany).toHaveBeenCalledTimes(2);
  });

  it('does not let an unrelated tenant-wide ADMIN row widen a TEACHER route', async () => {
    requireRoles(APP_ROLES.TEACHER);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: 'tenant-1', organization_id: null },
      { role: 'teacher', tenant_id: 'tenant-1', organization_id: SCHOOL_B },
    ]);
    prisma.organizations.findMany.mockResolvedValue([{ id: SCHOOL_A }]);

    const { ctx, request } = contextFor({
      query: { organization_id: SCHOOL_A },
    });

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_B],
    });
  });

  it('does not let an unknown tenant-wide role widen a valid scoped authorizer', async () => {
    requireRoles(APP_ROLES.TEACHER);
    prisma.user_roles.findMany.mockResolvedValue([
      {
        role: 'future_unknown_role',
        tenant_id: 'tenant-1',
        organization_id: null,
      },
      { role: 'teacher', tenant_id: 'tenant-1', organization_id: SCHOOL_B },
    ]);
    prisma.organizations.findMany.mockResolvedValue([{ id: SCHOOL_A }]);

    const { ctx } = contextFor({ query: { organization_id: SCHOOL_A } });

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('keeps an implied TEACHER capability paired with its CLASS_TEACHER school', async () => {
    prisma.organizations.findMany.mockResolvedValue([{ id: SCHOOL_B }]);
    requireRoles(APP_ROLES.TEACHER);
    prisma.user_roles.findMany.mockResolvedValue([
      {
        role: 'class_teacher',
        tenant_id: 'tenant-1',
        organization_id: SCHOOL_B,
      },
    ]);

    const { ctx, request } = contextFor({
      query: { organization_id: SCHOOL_B },
    });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.authorizedRoles).toEqual([APP_ROLES.TEACHER]);
    expect(request.authorizedRoleRows).toEqual([
      { role: APP_ROLES.CLASS_TEACHER, organization_id: SCHOOL_B },
    ]);
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_B],
    });
  });

  it('publishes full assigned roles while filtering route-authorizing rows', async () => {
    requireRoles(APP_ROLES.TEACHER);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
      { role: 'teacher', tenant_id: 'tenant-1', organization_id: SCHOOL_B },
    ]);

    const { ctx, request } = contextFor({});
    await expect(guard.canActivate(ctx)).resolves.toBe(true);

    expect(request.userRoles).toEqual([APP_ROLES.ADMIN, APP_ROLES.TEACHER]);
    expect(request.roleRows).toEqual([
      { role: APP_ROLES.ADMIN, organization_id: SCHOOL_A },
      { role: APP_ROLES.TEACHER, organization_id: SCHOOL_B },
    ]);
    expect(request.authorizedRoleRows).toEqual([
      { role: APP_ROLES.TEACHER, organization_id: SCHOOL_B },
    ]);
  });

  it('denies a request with no authorizing row before organization lookup', async () => {
    requireRoles(APP_ROLES.TEACHER);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
    ]);

    const { ctx } = contextFor({ query: { organization_id: SCHOOL_B } });

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      'Insufficient permissions',
    );
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();
  });
});
