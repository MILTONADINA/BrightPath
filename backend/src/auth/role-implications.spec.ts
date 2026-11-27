import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import {
  APP_ROLES,
  ROLE_ALIASES,
  expandRoleImplications,
  normalizeRole,
  type AppRole,
} from './app-roles';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';

/**
 * F0498 — a standalone `class_teacher` was routed by the portal to
 * /teacher/messages (roles-extended.ts grants it the route AND the
 * `message_parents` action) but every backend guard behind that page declares
 * @Roles(UserRole.TEACHER, ...) and RolesGuard matched roles by exact
 * membership, so GET /teacher/parents and POST /communication/messages both
 * 403'd. The fix is ONE canonical role-implication rule (class_teacher IS a
 * teacher) applied to route authorization.
 */

type CapturedRequest = {
  user: { sub: string; tenant_id: string };
  headers: Record<string, string>;
  query: Record<string, string>;
  body: Record<string, unknown>;
  userRoles?: AppRole[];
  authorizedRoles?: AppRole[];
  tenantId?: string;
};

describe('ROLE_IMPLICATIONS — class_teacher is-a teacher', () => {
  describe('expandRoleImplications', () => {
    it('adds the implied teacher role to a standalone class_teacher', () => {
      const expanded = expandRoleImplications([APP_ROLES.CLASS_TEACHER]);

      expect(expanded.length).toBeGreaterThan(0);
      expect(expanded).toContain(APP_ROLES.CLASS_TEACHER);
      expect(expanded).toContain(APP_ROLES.TEACHER);
    });

    it('does NOT imply class_teacher from a plain teacher (relation is one-way)', () => {
      const expanded = expandRoleImplications([APP_ROLES.TEACHER]);

      expect(expanded).toEqual([APP_ROLES.TEACHER]);
      expect(expanded).not.toContain(APP_ROLES.CLASS_TEACHER);
    });

    it('leaves an unrelated support role untouched', () => {
      const expanded = expandRoleImplications([APP_ROLES.LIBRARIAN]);

      expect(expanded).toEqual([APP_ROLES.LIBRARIAN]);
    });

    it('de-duplicates when both the implying and implied role are assigned', () => {
      const expanded = expandRoleImplications([
        APP_ROLES.CLASS_TEACHER,
        APP_ROLES.TEACHER,
      ]);

      expect(expanded).toHaveLength(2);
      expect(new Set(expanded).size).toBe(2);
    });
  });

  it('keeps class_teacher a DISTINCT canonical role (not an alias of teacher)', () => {
    // An alias would erase the identity that assessments-read / offline-preload
    // / misc-guardian-verify require by name.
    expect(normalizeRole('class_teacher')).toBe(APP_ROLES.CLASS_TEACHER);
    expect(ROLE_ALIASES['class_teacher']).toBeUndefined();
  });
});

describe('RolesGuard — class_teacher route authorization', () => {
  let guard: RolesGuard;
  let reflector: Reflector;
  let prisma: ReturnType<typeof requestSnapshotReads> & {
    user_roles: { findMany: jest.Mock; findFirst: jest.Mock };
  };

  const buildContext = (request: CapturedRequest): ExecutionContext =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => ({}),
      getClass: () => ({}),
    }) as ExecutionContext;

  const newRequest = (): CapturedRequest => ({
    user: { sub: 'user-ct', tenant_id: 'tenant-ct' },
    headers: {},
    query: {},
    body: {},
  });

  const declareRoles = (roles: AppRole[]) => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementation((key: string) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        if (key === IS_PUBLIC_KEY) return undefined;
        return roles;
      });
  };

  const assignRoles = (roles: string[]) => {
    prisma.user_roles.findMany.mockResolvedValue(
      roles.map((role) => ({ role, tenant_id: 'tenant-ct' })),
    );
  };

  beforeEach(() => {
    reflector = new Reflector();
    prisma = {
      // FR-014: the guard decides on the snapshot of a live tenant-ct principal.
      ...requestSnapshotReads({ tenantId: 'tenant-ct' }),
      user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    };
    guard = new RolesGuard(reflector, prisma as unknown as PrismaService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('admits a standalone class_teacher to a TEACHER-gated route', async () => {
    // The exact shape of GET /teacher/parents and the teacher-analytics routes.
    declareRoles([APP_ROLES.TEACHER, APP_ROLES.ADMIN]);
    assignRoles(['class_teacher']);
    const request = newRequest();

    await expect(guard.canActivate(buildContext(request))).resolves.toBe(true);
  });

  it('reports the implied teacher role as the authorizing role', async () => {
    declareRoles([APP_ROLES.TEACHER, APP_ROLES.ADMIN]);
    assignRoles(['class_teacher']);
    const request = newRequest();

    await guard.canActivate(buildContext(request));

    expect(request.authorizedRoles).toEqual([APP_ROLES.TEACHER]);
  });

  it('keeps request.userRoles the ASSIGNED set so per-role policy tables are not bypassed', async () => {
    // communication_role_permissions reads request.userRoles. If the implied
    // role leaked in, a tenant that explicitly denied `class_teacher` a channel
    // would be silently re-allowed via the unconfigured `teacher` row.
    declareRoles([APP_ROLES.TEACHER, APP_ROLES.ADMIN]);
    assignRoles(['class_teacher']);
    const request = newRequest();

    await guard.canActivate(buildContext(request));

    expect(request.userRoles).toEqual([APP_ROLES.CLASS_TEACHER]);
    expect(request.userRoles).not.toContain(APP_ROLES.TEACHER);
  });

  it('PRESERVES the deny for a plain teacher on a CLASS_TEACHER-only route', async () => {
    declareRoles([APP_ROLES.CLASS_TEACHER]);
    assignRoles(['teacher']);
    prisma.user_roles.findFirst.mockResolvedValue({ tenant_id: 'tenant-ct' });

    await expect(
      guard.canActivate(buildContext(newRequest())),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('PRESERVES the deny for an unrelated support role on a TEACHER route', async () => {
    declareRoles([APP_ROLES.TEACHER, APP_ROLES.ADMIN]);
    assignRoles(['librarian']);
    prisma.user_roles.findFirst.mockResolvedValue({ tenant_id: 'tenant-ct' });

    await expect(guard.canActivate(buildContext(newRequest()))).rejects.toThrow(
      'Insufficient permissions',
    );
  });

  it('PRESERVES the plain teacher path on a TEACHER route', async () => {
    declareRoles([APP_ROLES.TEACHER, APP_ROLES.ADMIN]);
    assignRoles(['teacher']);
    const request = newRequest();

    await expect(guard.canActivate(buildContext(request))).resolves.toBe(true);
    expect(request.authorizedRoles).toEqual([APP_ROLES.TEACHER]);
  });

  it('PRESERVES exact matching for a class_teacher on a CLASS_TEACHER route', async () => {
    declareRoles([APP_ROLES.CLASS_TEACHER, APP_ROLES.ADMIN]);
    assignRoles(['class_teacher']);
    const request = newRequest();

    await expect(guard.canActivate(buildContext(request))).resolves.toBe(true);
    expect(request.authorizedRoles).toEqual([APP_ROLES.CLASS_TEACHER]);
  });
});
