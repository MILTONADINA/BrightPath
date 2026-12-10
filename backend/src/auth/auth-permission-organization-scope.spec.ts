import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { RolesGuard, type RoleScopedRequest } from './roles.guard';
import { ROLES_KEY } from './roles.decorator';
import { APP_ROLES } from './app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';

const controllerWith = (callerRows: unknown[], targetRows: unknown[]) => {
  const prisma = {
    $queryRaw: jest
      .fn()
      .mockResolvedValueOnce(callerRows)
      .mockResolvedValueOnce(targetRows),
  };
  return {
    controller: new AuthController(prisma as never, {} as never),
    prisma,
  };
};

describe('AuthController permission target organization scope', () => {
  const request = {
    user: { sub: 'caller', tenant_id: 'tenant-1' },
  } as never;

  it('denies admin@school-A inspecting a school-B user', async () => {
    const { controller } = controllerWith(
      [{ role: 'admin', organization_id: 'school-a' }],
      [{ role: 'teacher', organization_id: 'school-b' }],
    );
    await expect(
      controller.checkPermission(request, {
        userId: 'target',
        action: 'read.grades',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('does not union an unrelated school-B role into admin authority', async () => {
    const { controller } = controllerWith(
      [
        { role: 'admin', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ],
      [{ role: 'teacher', organization_id: 'school-b' }],
    );
    await expect(
      controller.checkPermission(request, {
        userId: 'target',
        action: 'read.grades',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('preserves same-school inspection', async () => {
    const { controller } = controllerWith(
      [{ role: 'admin', organization_id: 'school-a' }],
      [{ role: 'teacher', organization_id: 'school-a' }],
    );
    await expect(
      controller.checkPermission(request, {
        userId: 'target',
        action: 'read.grades',
      }),
    ).resolves.toEqual({ allowed: true, roles: ['teacher'] });
  });

  it('preserves explicit tenant-wide evaluator authority', async () => {
    const { controller } = controllerWith(
      [{ role: 'admin', organization_id: null }],
      [{ role: 'teacher', organization_id: 'school-b' }],
    );
    await expect(
      controller.checkPermission(request, {
        userId: 'target',
        action: 'read.grades',
      }),
    ).resolves.toEqual({ allowed: true, roles: ['teacher'] });
  });

  it('fails closed when the target has no organization-bearing role row', async () => {
    const { controller } = controllerWith(
      [{ role: 'admin', organization_id: 'school-a' }],
      [],
    );
    await expect(
      controller.checkPermission(request, {
        userId: 'target',
        action: 'read.grades',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});

/**
 * BPB-SECURITY-PRINCIPAL-THREAT D4 surface (FR-009 / US-82.4,
 * BP-BLUEPRINT-0420-AC-001). The handler is called directly with every piece
 * of cached authority a client can still carry (token role claim, a stale
 * request.userRoles list, a visible navigation entry). After the exact
 * admin@school-A leaf grant is revoked, the next request is decided only from
 * the live rows: RolesGuard's per-request snapshot holds no grant for school
 * A, and the permission-check handler holds no evaluator authority.
 */
describe('BPB-SECURITY-PRINCIPAL-THREAT surface', () => {
  const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const TARGET = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  const cachedAdminUser = {
    sub: 'admin-1',
    tenant_id: 'tenant-1',
    role: 'admin',
    roles: ['admin'],
  };

  function guardWithLiveRows(
    rows: Array<{ role: string; organization_id: string | null }>,
  ) {
    // FR-014: the guard decides on the snapshot of a live tenant-1 principal.
    const reads = requestSnapshotReads();
    const prisma = {
      ...reads,
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            rows.map((r) => ({ ...r, tenant_id: 'tenant-1' })),
          ),
        findFirst: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      organizations: {
        ...reads.organizations,
        findMany: jest.fn(({ where }: { where: { id: { in: string[] } } }) =>
          Promise.resolve(where.id.in.map((id) => ({ id }))),
        ),
      },
      schools: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const reflector = {
      getAllAndOverride: jest.fn((key: string) =>
        key === ROLES_KEY ? [APP_ROLES.ADMIN] : undefined,
      ),
    } as unknown as Reflector;
    return {
      prisma,
      guard: new RolesGuard(reflector, prisma as unknown as PrismaService),
    };
  }

  function cachedRequest(): RoleScopedRequest & Record<string, unknown> {
    return {
      user: { ...cachedAdminUser },
      userRoles: [APP_ROLES.ADMIN],
      headers: { 'x-nav-visible': 'admin.permissions' },
      params: {},
      query: { organization_id: SCHOOL_A },
      body: {},
    } as unknown as RoleScopedRequest & Record<string, unknown>;
  }

  function contextFor(request: RoleScopedRequest): ExecutionContext {
    return {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;
  }

  it('BP-BLUEPRINT-0420-AC-001 Cached admin rank does not survive revocation of the exact leaf or resource grant', async () => {
    // Before revocation the live admin@school-A row admits the request and the
    // frozen snapshot records exactly that leaf grant.
    const before = guardWithLiveRows([
      { role: 'admin', organization_id: SCHOOL_A },
    ]);
    const firstRequest = cachedRequest();
    await expect(
      before.guard.canActivate(contextFor(firstRequest)),
    ).resolves.toBe(true);
    const firstSnapshot = firstRequest.authorizationSnapshot!;
    expect(Object.isFrozen(firstSnapshot.authority)).toBe(true);
    expect(firstSnapshot.authority.grants).toEqual([
      expect.objectContaining({
        capability: 'role:admin',
        scope: 'SCHOOL',
        organizationId: SCHOOL_A,
        tenantId: 'tenant-1',
      }),
    ]);

    // The exact leaf grant is revoked. The NEXT request still carries the
    // cached rank, token claim and navigation entry, and is denied on the live
    // grant; the guard re-read the rows under explicit tenant predicates.
    const revoked = guardWithLiveRows([]);
    const nextRequest = cachedRequest();
    await expect(
      revoked.guard.canActivate(contextFor(nextRequest)),
    ).rejects.toThrow(ForbiddenException);
    expect(revoked.prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'admin-1', tenant_id: 'tenant-1' },
      }),
    );

    // A same-tenant admin row at ANOTHER school is not unioned into school A:
    // the snapshot grant stays bound to school B and the school-A target fails.
    const otherSchool = guardWithLiveRows([
      { role: 'admin', organization_id: SCHOOL_B },
    ]);
    const otherRequest = cachedRequest();
    await expect(
      otherSchool.guard.canActivate(contextFor(otherRequest)),
    ).rejects.toThrow(NotFoundException);
    expect(otherRequest.authorizationSnapshot!.authority.grants).toEqual([
      expect.objectContaining({ scope: 'SCHOOL', organizationId: SCHOOL_B }),
    ]);

    // The handler called directly after revocation: the live caller rows are
    // empty, so the cached admin claim confers no evaluator authority and the
    // target's roles are never read.
    const revokedHandler = controllerWith([], []);
    await expect(
      revokedHandler.controller.checkPermission(
        { user: { ...cachedAdminUser } } as never,
        { userId: TARGET, action: 'read.grades' },
      ),
    ).resolves.toEqual({ allowed: false, roles: [] });
    expect(revokedHandler.prisma.$queryRaw).toHaveBeenCalledTimes(1);

    // A surviving admin row at school B does not inspect a school-A target.
    const otherSchoolHandler = controllerWith(
      [{ role: 'admin', organization_id: SCHOOL_B }],
      [{ role: 'teacher', organization_id: SCHOOL_A }],
    );
    await expect(
      otherSchoolHandler.controller.checkPermission(
        { user: { ...cachedAdminUser } } as never,
        { userId: TARGET, action: 'read.grades' },
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
