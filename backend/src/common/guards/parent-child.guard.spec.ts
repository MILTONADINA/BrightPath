import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { asPrisma } from '../testing/in-memory-where';
import { requestSnapshotPrisma } from '../testing/request-snapshot-prisma.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ParentChildGuard,
  validateParentChildAccess,
} from './parent-child.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../../auth/roles.guard';
import { APP_ROLES, ROLE_HIERARCHY } from '../../auth/app-roles';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../../auth/skip-roles.decorator';

describe('ParentChildGuard', () => {
  let guard: ParentChildGuard;
  let prisma: {
    guardians: { findFirst: jest.Mock };
    students: { findFirst: jest.Mock };
  };

  const createMockContext = (
    overrides: {
      user?: { sub: string; tenant_id?: string };
      userRoles?: string[];
      params?: Record<string, string>;
      query?: Record<string, string>;
      body?: Record<string, unknown>;
    } = {},
  ): ExecutionContext => {
    const request = {
      user: overrides.user ?? { sub: 'user-1', tenant_id: 'tenant-1' },
      userRoles: overrides.userRoles ?? ['parent'],
      params: overrides.params ?? {},
      query: overrides.query ?? {},
      body: overrides.body ?? {},
    };

    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => jest.fn(),
      getClass: () => jest.fn(),
    } as unknown as ExecutionContext;
  };

  beforeEach(async () => {
    prisma = {
      guardians: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      learner_relationships: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      students: {
        // Default: requester is NOT the student (not self) -> falls through
        // to the guardian link check, preserving existing parent-flow tests.
        findFirst: jest.fn().mockResolvedValue(null),
      },
      organizations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ParentChildGuard,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    guard = module.get<ParentChildGuard>(ParentChildGuard);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  // ============ STAFF BYPASS ============

  it('should allow admin users without checking parent-child link', async () => {
    const context = createMockContext({
      userRoles: ['admin'],
      params: { studentId: 'student-1' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('should allow teacher users without checking parent-child link', async () => {
    const context = createMockContext({
      userRoles: ['teacher'],
      params: { studentId: 'student-1' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('should allow principal users without checking parent-child link', async () => {
    const context = createMockContext({
      userRoles: ['principal'],
      params: { studentId: 'student-1' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('should allow users with both parent and admin roles (staff override)', async () => {
    const context = createMockContext({
      userRoles: ['parent', 'admin'],
      params: { studentId: 'student-1' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('does not let an irrelevant LIBRARIAN role bypass a PARENT route check', async () => {
    const request = {
      user: { sub: 'parent-user-1', tenant_id: 'tenant-1' },
      headers: {},
      userRoles: [] as string[],
      params: { studentId: 'victim-student' },
      query: {},
      body: {},
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as ExecutionContext;
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        if (key === ROLES_KEY) {
          return [
            APP_ROLES.ADMIN,
            APP_ROLES.FINANCE,
            APP_ROLES.STUDENT,
            APP_ROLES.PARENT,
          ];
        }
        return undefined;
      }),
    } as unknown as Reflector;
    const rolesGuard = new RolesGuard(
      reflector,
      // FR-014: RolesGuard reads one per-request snapshot of the live rows.
      asPrisma(
        requestSnapshotPrisma('tenant-1', {
          user_roles: {
            findMany: jest.fn().mockResolvedValue([
              { role: 'parent', tenant_id: 'tenant-1' },
              { role: 'librarian', tenant_id: 'tenant-1' },
            ]),
            findFirst: jest.fn(),
          },
        }),
      ),
    );
    prisma.guardians.findFirst.mockResolvedValue(null);

    await expect(rolesGuard.canActivate(context)).resolves.toBe(true);
    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('treats a rank-only role (level >= 80, not in LEARNER_ROLES) as staff', async () => {
    ROLE_HIERARCHY['rank_probe_role'] = 90;
    try {
      const context = createMockContext({
        userRoles: ['rank_probe_role'],
        params: { studentId: 'victim-student' },
      });
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    } finally {
      delete ROLE_HIERARCHY['rank_probe_role'];
    }
  });

  // ============ PARENT ACCESS (LINKED) ============

  it('should allow parent access when linked to student via studentId param', async () => {
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });

    const context = createMockContext({
      user: { sub: 'parent-user-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
      params: { studentId: 'student-1' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'parent-user-1',
        tenant_id: 'tenant-1',
        student_guardians: {
          some: {
            student_id: 'student-1',
            tenant_id: 'tenant-1',
          },
        },
      },
      select: { id: true },
    });
  });

  it('should allow parent access when linked to student via :id param', async () => {
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });

    const context = createMockContext({
      user: { sub: 'parent-user-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
      params: { id: 'student-1' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).toHaveBeenCalled();
  });

  it('scopes the parent link query to the tenant even when the identity-relationships flag is on', async () => {
    // INV-TENANCY-012: with a link on file, the guard must query with the
    // tenant predicate — a tenantless query would match any tenant.
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });
    // Live-path (flag ON) needs matching relationship rows.
    (prisma as Record<string, unknown>).guardians.findMany.mockResolvedValue([
      { id: 'guardian-1' },
    ]);
    (
      prisma as Record<string, unknown>
    ).organizations.findMany.mockResolvedValue([{ id: 'org-1' }]);
    // The live path resolves the learner's own school inside the tenant; the
    // self lookup (which filters on profile_id) still finds nothing.
    prisma.students.findFirst.mockImplementation(
      async (args: unknown): Promise<unknown> => {
        const where = (args as { where?: { profile_id?: string } }).where;
        if (where?.profile_id !== undefined) return null;
        return { id: 'student-1', organization_id: 'org-1' };
      },
    );
    (
      prisma as Record<string, unknown>
    ).learner_relationships.findMany.mockResolvedValue([
      {
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        learner_id: 'student-1',
        party_type: 'principal',
        party_id: 'parent-user-1',
        purpose: 'guardian',
        state: 'active',
        effective_from: new Date('2020-01-01'),
        effective_to: null,
      },
    ]);
    const context = createMockContext({
      user: { sub: 'parent-user-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
      params: { studentId: 'student-1' },
    });
    const originalEnv = process.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
    process.env.BP_FLAG_IDENTITY_RELATIONSHIPS = 'on';
    let result: unknown;
    try {
      result = await guard.canActivate(context);
    } finally {
      if (originalEnv === undefined)
        delete process.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
      else process.env.BP_FLAG_IDENTITY_RELATIONSHIPS = originalEnv;
    }
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'parent-user-1',
        tenant_id: 'tenant-1',
        student_guardians: {
          some: { student_id: 'student-1', tenant_id: 'tenant-1' },
        },
      },
      select: { id: true },
    });
  });

  it('should allow parent access when studentId is in query params', async () => {
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });

    const context = createMockContext({
      user: { sub: 'parent-user-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
      query: { studentId: 'student-1' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).toHaveBeenCalled();
  });

  it('should allow parent access when student_id is in request body', async () => {
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });

    const context = createMockContext({
      user: { sub: 'parent-user-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
      body: { student_id: 'student-1' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).toHaveBeenCalled();
  });

  // R-IDOR: the snake_case ?student_id fallback. The portal/dart-sdk wire
  // ?student_id (not ?studentId) on several per-student reads; before the
  // extractor read it, the guard silently no-opped and a parent could read any
  // same-tenant child's data via ?student_id. These two assert the fallback.
  it('should allow parent access when student_id is in query params (snake_case)', async () => {
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });

    const context = createMockContext({
      user: { sub: 'parent-user-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
      query: { student_id: 'student-1' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).toHaveBeenCalled();
  });

  it('should DENY a parent NOT linked to a student supplied via ?student_id', async () => {
    prisma.guardians.findFirst.mockResolvedValue(null);

    const context = createMockContext({
      user: { sub: 'parent-user-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
      query: { student_id: 'other-student-1' },
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
  });

  // ============ PARENT ACCESS DENIED ============

  it('should deny parent access when NOT linked to student', async () => {
    prisma.guardians.findFirst.mockResolvedValue(null);

    const context = createMockContext({
      user: { sub: 'parent-user-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
      params: { studentId: 'other-student-1' },
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(guard.canActivate(context)).rejects.toThrow(
      "You can only access your own children's data",
    );
  });

  // R18 regression: the guard must validate EVERY studentId candidate, not just
  // the highest-precedence source. A parent/student cannot smuggle a victim's id
  // in the body while passing their own child in the query (or vice versa).
  it('denies when a victim studentId is smuggled in the body past an own-child query id', async () => {
    prisma.guardians.findFirst.mockImplementation((args: unknown) => {
      const sid = (
        args as {
          where?: { student_guardians?: { some?: { student_id?: string } } };
        }
      ).where?.student_guardians?.some?.student_id;
      return Promise.resolve(sid === 'own-child' ? { id: 'g1' } : null);
    });

    const context = createMockContext({
      user: { sub: 'parent-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
      query: { studentId: 'own-child' },
      body: { studentId: 'victim-child' },
    });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('allows when every studentId candidate resolves to the caller’s own child', async () => {
    prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' });

    const context = createMockContext({
      user: { sub: 'parent-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
      body: { studentId: 'own-child' },
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  // ============ EDGE CASES ============

  it('should pass through when no user on request', async () => {
    const request = {
      user: undefined,
      userRoles: ['parent'],
      params: { studentId: 'student-1' },
      query: {},
      body: {},
    };

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => jest.fn(),
      getClass: () => jest.fn(),
    } as unknown as ExecutionContext;

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('should pass through when no studentId in request', async () => {
    const context = createMockContext({
      userRoles: ['parent'],
      params: {},
      query: {},
      body: {},
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('should pass through when user has no roles', async () => {
    const context = createMockContext({
      userRoles: [],
      params: { studentId: 'student-1' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('should check parent link for student role too', async () => {
    prisma.guardians.findFirst.mockResolvedValue(null);

    const context = createMockContext({
      user: { sub: 'student-user-1', tenant_id: 'tenant-1' },
      userRoles: ['student'],
      params: { studentId: 'other-student-1' },
    });

    // Students also have hierarchy level >= 80, so they are subject to the guard.
    // A student user who is not linked as a guardian will be denied.
    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
  });

  // ============ STUDENT-SELF ACCESS ============

  it('should allow a student to access their OWN records (profile_id == sub)', async () => {
    // The students row id === requested studentId is owned by this auth user.
    prisma.students.findFirst.mockResolvedValue({ id: 'student-self-1' });

    const context = createMockContext({
      user: { sub: 'student-auth-1', tenant_id: 'tenant-1' },
      userRoles: ['student'],
      params: { studentId: 'student-self-1' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    // Self-ownership resolves first; the guardian link is never consulted.
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'student-self-1',
        profile_id: 'student-auth-1',
        tenant_id: 'tenant-1',
      },
      select: { id: true },
    });
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it("should deny a student requesting a DIFFERENT student's records", async () => {
    // Not self (no owned row) and not a guardian -> denied.
    prisma.students.findFirst.mockResolvedValue(null);
    prisma.guardians.findFirst.mockResolvedValue(null);

    const context = createMockContext({
      user: { sub: 'student-auth-1', tenant_id: 'tenant-1' },
      userRoles: ['student'],
      params: { studentId: 'other-student-9' },
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('fails closed (403, no query) for a student caller with no tenant_id', async () => {
    prisma.students.findFirst.mockResolvedValue({ id: 'student-self-1' });

    const context = createMockContext({
      user: { sub: 'student-auth-1' },
      userRoles: ['student'],
      params: { studentId: 'student-self-1' },
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('should prefer params.studentId over params.id', async () => {
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });

    const context = createMockContext({
      user: { sub: 'parent-user-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
      params: { studentId: 'student-from-studentId', id: 'student-from-id' },
    });

    await guard.canActivate(context);
    expect(prisma.guardians.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          student_guardians: {
            some: {
              student_id: 'student-from-studentId',
              tenant_id: 'tenant-1',
            },
          },
        }),
      }),
    );
  });

  it('fails closed (403, no query) for a parent caller with no tenant_id', async () => {
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });

    const context = createMockContext({
      user: { sub: 'parent-user-1' },
      userRoles: ['parent'],
      params: { studentId: 'student-1' },
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  // Branch coverage: L66 arm=1 — userRoles is undefined on request
  describe('canActivate branch: undefined userRoles', () => {
    it('should default to empty array when userRoles is undefined', async () => {
      const req = { user: { sub: 'user1' }, params: {}, query: {}, body: {} };
      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as any;
      const result = await guard.canActivate(context);
      expect(result).toBe(true); // empty roles means not parent-only, so allowed
    });
  });

  // Branch coverage: L137 arm=1 — body is undefined, no studentId from body
  describe('canActivate branch: undefined body', () => {
    it('should handle undefined body gracefully', async () => {
      const req = {
        user: { sub: 'user1' },
        userRoles: ['parent'],
        params: {},
        query: {},
        body: undefined,
      };
      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as any;
      // Parent with no studentId => nothing to guard, returns true
      const result = await guard.canActivate(context);
      expect(result).toBe(true);
    });
  });
});

// ============ validateParentChildAccess helper ============

describe('validateParentChildAccess', () => {
  let prisma: {
    guardians: { findFirst: jest.Mock };
    students: { findFirst: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      guardians: {
        findFirst: jest.fn(),
      },
      students: {
        // Default: requester is NOT the student (not self) -> falls through
        // to the guardian link check, preserving existing parent-flow tests.
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
  });

  it('should not check DB for staff roles', async () => {
    await validateParentChildAccess(
      asPrisma(prisma),
      'user-1',
      'student-1',
      ['admin'],
      'tenant-1',
    );

    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('should not check DB for teacher roles', async () => {
    await validateParentChildAccess(
      asPrisma(prisma),
      'user-1',
      'student-1',
      ['teacher'],
      'tenant-1',
    );

    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('does not treat a rank-only role (level >= 80, not in LEARNER_ROLES) as learner-only', async () => {
    ROLE_HIERARCHY['rank_probe_role'] = 90;
    try {
      await expect(
        validateParentChildAccess(
          asPrisma(prisma),
          'user-1',
          'victim-student',
          ['rank_probe_role'],
          'tenant-1',
        ),
      ).resolves.toBeUndefined();
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    } finally {
      delete ROLE_HIERARCHY['rank_probe_role'];
    }
  });

  it('should allow linked parent', async () => {
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });

    await expect(
      validateParentChildAccess(
        asPrisma(prisma),
        'parent-user-1',
        'student-1',
        ['parent'],
        'tenant-1',
      ),
    ).resolves.toBeUndefined();

    expect(prisma.guardians.findFirst).toHaveBeenCalled();
  });

  it('should throw ForbiddenException for unlinked parent', async () => {
    prisma.guardians.findFirst.mockResolvedValue(null);

    await expect(
      validateParentChildAccess(
        asPrisma(prisma),
        'parent-user-1',
        'other-student',
        ['parent'],
        'tenant-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should allow a student to access their OWN record (profile_id == userId)', async () => {
    prisma.students.findFirst.mockResolvedValue({ id: 'student-self-1' });

    await expect(
      validateParentChildAccess(
        asPrisma(prisma),
        'student-auth-1',
        'student-self-1',
        ['student'],
        'tenant-1',
      ),
    ).resolves.toBeUndefined();

    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'student-self-1',
        profile_id: 'student-auth-1',
        tenant_id: 'tenant-1',
      },
      select: { id: true },
    });
    // Self-ownership resolves first; the guardian link is never consulted.
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it("should deny a student requesting a DIFFERENT student's record", async () => {
    prisma.students.findFirst.mockResolvedValue(null);
    prisma.guardians.findFirst.mockResolvedValue(null);

    await expect(
      validateParentChildAccess(
        asPrisma(prisma),
        'student-auth-1',
        'other-student-9',
        ['student'],
        'tenant-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it.each([undefined, ''])(
    'fails closed (403, no query) for a student with tenantId %p',
    async (tenantId) => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-self-1' });

      await expect(
        validateParentChildAccess(
          asPrisma(prisma),
          'student-auth-1',
          'student-self-1',
          ['student'],
          tenantId,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    },
  );

  it('should skip check for empty roles', async () => {
    await validateParentChildAccess(
      asPrisma(prisma),
      'user-1',
      'student-1',
      [],
      'tenant-1',
    );

    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('should skip check for mixed parent+staff roles', async () => {
    await validateParentChildAccess(
      asPrisma(prisma),
      'user-1',
      'student-1',
      ['parent', 'teacher'],
      'tenant-1',
    );

    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  // Branch coverage: L213/217 arm=1 — tenantId is undefined in guardian check
  describe('validateParentChildAccess branch: no tenantId', () => {
    it('never queries without a tenant: a parent with no tenantId is refused', async () => {
      prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' });
      await expect(
        validateParentChildAccess(
          asPrisma(prisma),
          'user-1',
          'student-1',
          ['parent'],
          undefined,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });
  });
});
