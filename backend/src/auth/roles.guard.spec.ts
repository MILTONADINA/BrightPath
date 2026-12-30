import { Test, TestingModule } from '@nestjs/testing';
import { RolesGuard, type RoleScopedRequest } from './roles.guard';
import {
  liveOperatorGrantReads,
  tenantlessProfileReads,
} from './live-operator.spec-helper';
import { fixture } from './refusal-proof.spec-helper';
import { Reflector } from '@nestjs/core';
import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { HttpArgumentsHost } from '@nestjs/common/interfaces';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from './app-roles';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';

import { ROLES_KEY } from './roles.decorator';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import { SaasRenewalPlatformController } from '../subscriptions/lifecycle/saas-renewal-platform.controller';
import { SAAS_LIFECYCLE_GUARD_INVENTORY } from '../subscriptions/lifecycle/saas-lifecycle-guard-inventory';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;
  let mockPrismaService: ReturnType<typeof requestSnapshotReads> & {
    user_roles: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    mockPrismaService = {
      // FR-014: RolesGuard decides on the per-request snapshot, built from
      // these live reads for a live principal of tenant-1.
      ...requestSnapshotReads(),
      user_roles: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesGuard,
        {
          provide: Reflector,
          useValue: {
            get: jest.fn(),
            getAllAndOverride: jest.fn(),
          },
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    guard = module.get<RolesGuard>(RolesGuard);
    reflector = module.get<Reflector>(Reflector);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  /** FR-014: the trusted tenant is the live profile tenant, not a JWT field. */
  function profileWithoutTenant(): void {
    mockPrismaService.profiles.findUnique.mockResolvedValue({
      tenant_id: null,
      organization_id: null,
      status: 'active',
      updated_at: new Date('2026-01-01T00:00:00Z'),
      must_change_password: false,
    });
  }

  /** Every role read is confined to the live profile tenant. */
  function expectRoleReadsOnlyIn(tenantId: string | null): void {
    for (const [args] of mockPrismaService.user_roles.findMany.mock.calls) {
      expect(args.where).toEqual({ user_id: 'user-1', tenant_id: tenantId });
    }
  }

  describe('canActivate - no roles declared (fail closed)', () => {
    it('should DENY when no roles are declared and route is not @Public/@SkipRoles', async () => {
      // SKIP_ROLES_KEY => undefined, ROLES_KEY => undefined, IS_PUBLIC_KEY => undefined
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

      const context = createMockExecutionContext();

      await expect(guard.canActivate(context)).rejects.toThrow(
        'no role policy configured',
      );
      expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('should DENY when an empty roles array is declared (BFLA-by-omission)', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        if (key === IS_PUBLIC_KEY) return undefined;
        return []; // ROLES_KEY
      });

      const context = createMockExecutionContext();

      await expect(guard.canActivate(context)).rejects.toThrow(
        'no role policy configured',
      );
    });

    it('should ALLOW when no roles are declared but route is @Public', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        if (key === IS_PUBLIC_KEY) return true;
        return undefined; // ROLES_KEY
      });

      const context = createMockExecutionContext();
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
      expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('canActivate - authentication required', () => {
    it('should throw when user is not authenticated', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      const context = createMockExecutionContext(undefined);

      await expect(guard.canActivate(context)).rejects.toThrow();
    });
  });

  describe('canActivate - role verification', () => {
    it('should allow access when user has required role', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', tenant_id: 'tenant-1' },
      ]);

      const context = createMockExecutionContext({
        sub: 'user-1',
        roles: ['admin'],
      });
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('should allow access for teacher when required', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.TEACHER];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', tenant_id: 'tenant-1' },
      ]);

      const context = createMockExecutionContext({
        sub: 'user-1',
        roles: ['teacher'],
      });
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('publishes scope from the same rows that authorize the route', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        {
          role: 'admin',
          tenant_id: 'tenant-1',
          organization_id: 'school-a',
        },
        {
          role: 'teacher',
          tenant_id: 'tenant-1',
          organization_id: 'school-b',
        },
      ]);
      const request: Record<string, unknown> = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        headers: {},
        query: {},
        body: {},
      };
      const context = {
        switchToHttp: () => ({ getRequest: () => request }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.authorizedRoleRows).toEqual([
        { role: 'admin', organization_id: 'school-a' },
      ]);
      expect(request.organizationScope).toEqual({
        tenantWide: false,
        organizationIds: ['school-a'],
      });
    });
  });

  describe('canActivate - tenant isolation', () => {
    it('should query database for user roles', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.TEACHER];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', tenant_id: 'tenant-1' },
      ]);

      const context = createMockExecutionContext({
        sub: 'user-1',
        roles: ['teacher'],
      });
      await guard.canActivate(context);

      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalled();
      const query = mockPrismaService.user_roles.findMany.mock.calls[0][0];
      expect(query.take).toBeUndefined();
      // INV-TENANCY-002: distinct on role ALONE collapses a school-A row and a
      // school-B row into one and discards the school the capability came from.
      expect(query.distinct).toEqual(['role', 'organization_id']);
    });
  });

  describe('canActivate - SkipRoles', () => {
    it('should allow access when @SkipRoles is set', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return true;
        return [APP_ROLES.ADMIN];
      });

      const context = createMockExecutionContext({ sub: 'user-1' });
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
      expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('canActivate - insufficient roles', () => {
    it('should throw ForbiddenException when user lacks required role', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'student', tenant_id: 'tenant-1' },
      ]);

      const context = createMockExecutionContext({ sub: 'user-1' });

      await expect(guard.canActivate(context)).rejects.toThrow(
        'Insufficient permissions',
      );
    });
  });

  describe('canActivate - no roles assigned', () => {
    it('should throw when user has no roles at all', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([]);
      mockPrismaService.user_roles.findFirst.mockResolvedValue(null);

      const context = createMockExecutionContext({ sub: 'user-1' });

      await expect(guard.canActivate(context)).rejects.toThrow(
        'No roles assigned',
      );
    });

    it('should not query another tenant to shape the denial', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([]);
      mockPrismaService.user_roles.findFirst.mockResolvedValue(null);

      const context = createMockExecutionContext({ sub: 'user-1' });

      await expect(guard.canActivate(context)).rejects.toThrow(
        'No roles assigned',
      );
      // FR-014: the empty snapshot row set IS the denial; no second
      // (possibly cross-tenant) diagnostic read is issued.
      expect(mockPrismaService.user_roles.findFirst).not.toHaveBeenCalled();
      expectRoleReadsOnlyIn('tenant-1');
    });
  });

  describe('canActivate - tenant spoofing prevention', () => {
    it('should throw when X-Tenant-ID header mismatches JWT tenant', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      const context = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { sub: 'user-1', tenant_id: 'tenant-1' },
            headers: { 'x-tenant-id': 'evil-tenant' },
            query: {},
            body: {},
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as any;

      await expect(guard.canActivate(context)).rejects.toThrow(
        'Tenant context mismatch',
      );
    });

    it('should throw when X-Tenant-ID header is supplied but JWT has NO tenant', async () => {
      // Core vulnerability: a null JWT tenant must NOT fall back to the
      // attacker-controlled header. The mismatch check is unconditional.
      profileWithoutTenant();
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      const context = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { sub: 'user-1' }, // no tenant_id in JWT
            headers: { 'x-tenant-id': 'evil-tenant' },
            query: {},
            body: {},
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(context)).rejects.toThrow(
        'Tenant context mismatch',
      );
      // FR-014: the snapshot reads roles before the spoof check, but only in
      // the live profile tenant (here: global rows), never the header tenant.
      expectRoleReadsOnlyIn(null);
    });
  });

  describe('supplied tenant_id is spoof-detection only (never a derivation source)', () => {
    it('should ALLOW when query tenant_id matches the JWT tenant', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', tenant_id: 'tenant-1' },
      ]);

      const context = createMockExecutionContext(
        { sub: 'user-1', tenant_id: 'tenant-1' },
        {},
        { tenant_id: 'tenant-1' },
      );

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
      // The DB query is scoped to the JWT tenant, not the supplied value.
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'user-1', tenant_id: 'tenant-1' },
        }),
      );
    });

    it('should ALLOW when body tenant_id matches the JWT tenant', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', tenant_id: 'tenant-1' },
      ]);

      const context = createMockExecutionContext(
        { sub: 'user-1', tenant_id: 'tenant-1' },
        {},
        {},
        { tenant_id: 'tenant-1' },
      );

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should DENY a supplied query tenant_id when the JWT has NO tenant (no fallback)', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      // user has no tenant_id in JWT — the old code used the query value as the
      // effective tenant; the new code rejects it as a spoof attempt.
      profileWithoutTenant();
      const context = createMockExecutionContext(
        { sub: 'user-1' },
        {},
        { tenant_id: 'attacker-tenant' },
      );

      await expect(guard.canActivate(context)).rejects.toThrow(
        'Tenant context mismatch',
      );
      expectRoleReadsOnlyIn(null);
    });

    it('should DENY a supplied body tenant_id when the JWT has NO tenant (no fallback)', async () => {
      profileWithoutTenant();
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      const context = createMockExecutionContext(
        { sub: 'user-1' },
        {},
        {},
        { tenant_id: 'attacker-tenant' },
      );

      await expect(guard.canActivate(context)).rejects.toThrow(
        'Tenant context mismatch',
      );
    });
  });

  // A missing profile tenant permits only global (tenant_id NULL) roles. It
  // must never promote a tenant role into request.tenantId.
  describe('canActivate — no tenant context available', () => {
    it('queries only global roles when the profile has no tenant', async () => {
      profileWithoutTenant();
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', tenant_id: 't-a' },
        { role: 'admin', tenant_id: 't-b' },
      ]);

      const context = createMockExecutionContext({ sub: 'user-1' }, {}, {}, {});

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'user-1', tenant_id: null },
        }),
      );
    });

    it('skips tenant assignment when single role has null tenant_id', async () => {
      profileWithoutTenant();
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', tenant_id: null },
      ]);

      const context = createMockExecutionContext({ sub: 'user-1' }, {}, {}, {});

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
    });

    it('rejects a planted tenant role instead of deriving tenant access from it', async () => {
      profileWithoutTenant();
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });
      mockPrismaService.user_roles.findMany.mockImplementation(({ where }) =>
        Promise.resolve(
          where.tenant_id === null
            ? []
            : [{ role: 'admin', tenant_id: 'tenant-from-role' }],
        ),
      );
      mockPrismaService.user_roles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-from-role',
      });
      const request = {
        user: { sub: 'orphan-user' },
        headers: {},
        query: {},
        body: {},
      };
      const context = {
        switchToHttp: () => ({ getRequest: () => request }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as unknown as ExecutionContext;

      // FR-014: a tenant-less profile reads only GLOBAL rows, so the planted
      // tenant row never enters the snapshot and the caller has no roles.
      await expect(guard.canActivate(context)).rejects.toThrow(
        new ForbiddenException('No roles assigned to this user'),
      );
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'orphan-user', tenant_id: null },
        }),
      );
      expect((request as { tenantId?: string }).tenantId).toBeUndefined();
    });
  });
});

function createMockExecutionContext(
  user?: {
    roles?: string[];
    sub?: string;
  },
  headers?: Record<string, string>,
  query?: Record<string, string>,
  body?: Record<string, unknown>,
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        user: user || { sub: 'user-1', roles: [] },
        headers: headers || {},
        query: query || {},
        body: body || {},
      }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as ExecutionContext;
}

describe('RolesGuard — additional coverage', () => {
  it('should read tenant_id from request body for spoof detection', async () => {
    const { RolesGuard } = require('./roles.guard');
    const { Reflector } = require('@nestjs/core');
    const { SKIP_ROLES_KEY } = require('./skip-roles.decorator');
    const reflector = new Reflector();
    // Roles declared so we get past the fail-closed gate and reach the
    // getSuppliedTenantId() body branch. Body tenant matches JWT tenant.
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementation((key: string) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return ['admin'];
      });
    const findMany = jest
      .fn()
      .mockResolvedValue([{ role: 'admin', tenant_id: 'bt1' }]);
    const guard = new RolesGuard(reflector, {
      ...requestSnapshotReads({ tenantId: 'bt1' }),
      user_roles: { findMany, findFirst: jest.fn() },
    } as any);
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({
          user: { sub: 'u1', tenant_id: 'bt1' },
          headers: {},
          query: {},
          body: { tenant_id: 'bt1' },
        }),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as any;
    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
    // Scoping uses the JWT tenant, confirming the body value was only consulted
    // for the spoof check.
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'u1', tenant_id: 'bt1' },
      }),
    );
  });

  it('should throw UnauthorizedException when user has no sub or userId (line 77)', async () => {
    const { RolesGuard } = require('./roles.guard');
    const { Reflector } = require('@nestjs/core');
    const { UnauthorizedException } = require('@nestjs/common');
    const { SKIP_ROLES_KEY } = require('./skip-roles.decorator');
    const reflector = new Reflector();
    // Return false for SKIP_ROLES_KEY, return ['admin'] for ROLES_KEY
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementation((key: string) => {
        if (key === SKIP_ROLES_KEY) return false;
        return ['admin'];
      });
    const guard = new RolesGuard(reflector, {
      user_roles: { findMany: jest.fn() },
    } as any);
    // User exists but has no sub or userId
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({
          user: { email: 'test@test.com' },
          headers: {},
          query: {},
          body: {},
        }),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as any;
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  // L146 (historical): the guard once took the tenant from a caller's single
  // role row. It now derives the tenant ONLY from the live profile snapshot,
  // so these blocks prove the fallback is gone: a tenantless principal's role
  // read is bound to tenant_id NULL and no tenant is published from a role row.
  const tenantlessGuard = (
    roles: Array<{
      role: string;
      tenant_id: string | null;
      organization_id: string | null;
    }>,
  ) => {
    const reflector = new Reflector();
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementation((key: unknown) =>
        key === ROLES_KEY ? ['admin'] : undefined,
      );
    const prisma = requestSnapshotReads({ tenantId: null, roles });
    return {
      prisma,
      guard: new RolesGuard(reflector, fixture<PrismaService>(prisma)),
    };
  };
  const tenantlessRequest = (): RoleScopedRequest =>
    fixture<RoleScopedRequest>({
      user: { sub: 'u1', userId: 'u1' },
      headers: {},
      query: {},
      body: {},
    });
  const contextFor = (req: RoleScopedRequest): ExecutionContext =>
    fixture<ExecutionContext>({
      switchToHttp: () => fixture<HttpArgumentsHost>({ getRequest: () => req }),
      getHandler: () => ({}),
      getClass: () => ({}),
    });

  describe('canActivate branch: single role with tenant_id', () => {
    it('should handle user with single role that has tenant_id', async () => {
      // A tenantless principal whose (planted) only row is tenant-scoped: the
      // tenant-bound read returns nothing for it, so the guard refuses.
      const { guard, prisma } = tenantlessGuard([]);
      const req = tenantlessRequest();
      await expect(guard.canActivate(contextFor(req))).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ user_id: 'u1', tenant_id: null }),
        }),
      );
      expect(req.tenantId).toBeUndefined();
    });
  });

  describe('canActivate — single role tenant fallback', () => {
    it('should use tenant_id from single user role when no tenantId header — NOT_PROVEN: fallback removed; proves the role tenant is never adopted', async () => {
      // Even if the store handed back a tenant-scoped row (the tenant-NULL
      // read predicate, asserted above, is what keeps such rows out), the
      // guard never adopts that row's tenant: request.tenantId stays unset.
      const { guard } = tenantlessGuard([
        { role: 'admin', tenant_id: 'tenant-from-role', organization_id: null },
      ]);
      const req = tenantlessRequest();
      await expect(guard.canActivate(contextFor(req))).resolves.toBe(true);
      expect(req.tenantId).toBeUndefined();
    });
  });

  describe('canActivate — single tenant auto-assign', () => {
    it('should auto-assign tenantId when user has exactly one role with tenant — NOT_PROVEN: auto-assign removed; proves a GLOBAL row admits without a tenant', async () => {
      const { guard } = tenantlessGuard([
        { role: 'admin', tenant_id: null, organization_id: null },
      ]);
      const req = tenantlessRequest();
      await expect(guard.canActivate(contextFor(req))).resolves.toBe(true);
      expect(req.tenantId).toBeUndefined();
      expect(req.userRoles).toEqual(['admin']);
    });
  });
});

/**
 * Feature 82 D3 anchor (BP-BLUEPRINT-0420-AC-001, FR-009, US-82.4). Authority
 * is the LIVE user_roles read of this request: a cached rank, a role claim on
 * the token or a still-visible navigation entry never keeps access alive, and
 * a same-tenant other-school role is not unioned into the authority.
 */
describe('BPB-SECURITY-PRINCIPAL-THREAT domain', () => {
  const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  function build(
    rows: Array<{ role: string; organization_id: string | null }>,
  ) {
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
        key === SKIP_ROLES_KEY || key === IS_PUBLIC_KEY
          ? undefined
          : key === 'roles'
            ? [APP_ROLES.ADMIN]
            : undefined,
      ),
    } as unknown as Reflector;
    return {
      prisma,
      guard: new RolesGuard(reflector, prisma as unknown as PrismaService),
    };
  }

  function cachedAdminRequest(organizationId: string) {
    const request: Record<string, unknown> = {
      // Cached authority the client still holds: a rank claim on the token,
      // a previously attached role list and a visible navigation entry.
      user: {
        sub: 'admin-1',
        tenant_id: 'tenant-1',
        roles: ['admin'],
        role: 'admin',
      },
      userRoles: [APP_ROLES.ADMIN],
      headers: { 'x-nav-visible': 'admin.staff' },
      params: {},
      query: { organization_id: organizationId },
      body: {},
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;
    return { request, context };
  }

  it('BP-BLUEPRINT-0420-AC-001 Cached admin rank does not survive revocation of the exact leaf or resource grant', async () => {
    // Before revocation: the live admin@school-A row authorizes school A.
    const before = build([{ role: 'admin', organization_id: SCHOOL_A }]);
    await expect(
      before.guard.canActivate(cachedAdminRequest(SCHOOL_A).context),
    ).resolves.toBe(true);

    // After revoking admin@school-A, only teacher@school-B is live: the cached
    // rank, token role claim and navigation entry do not keep access alive.
    const revoked = build([{ role: 'teacher', organization_id: SCHOOL_B }]);
    await expect(
      revoked.guard.canActivate(cachedAdminRequest(SCHOOL_A).context),
    ).rejects.toThrow(ForbiddenException);
    expect(revoked.prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'admin-1', tenant_id: 'tenant-1' },
      }),
    );

    // A same-tenant admin row at ANOTHER school is not unioned into school A.
    const otherSchool = build([{ role: 'admin', organization_id: SCHOOL_B }]);
    await expect(
      otherSchool.guard.canActivate(cachedAdminRequest(SCHOOL_A).context),
    ).rejects.toThrow(NotFoundException);
  });
});

/**
 * Feature 93 Test Coverage Map, task D3 (US-93.3): an in-process mutation
 * drill of the inventoried actor guard G93-RENEW-ACTOR. The acceptance is
 * "a school administrator cannot request a renewal; the platform operator
 * can". Weakening only the @Roles(PLATFORM_ADMIN) policy of the renewal
 * controller must make that acceptance fail, and restoring it must make it
 * pass again. The drill runs the real RolesGuard with the real Reflector.
 */
describe('RolesGuard', () => {
  const SUB = '11111111-1111-4111-8111-111111111111';
  const ROWS = [
    { user_id: 'school-admin', tenant_id: 'tenant-1', role: 'admin' },
    { user_id: 'operator', tenant_id: null, role: 'platform_admin' },
  ];

  function guardWithRows(): RolesGuard {
    // FR-014: each subject's live profile tenant scopes its role read.
    const profileTenant: Record<string, string | null> = {
      'school-admin': 'tenant-1',
      operator: null,
    };
    const prisma = {
      ...requestSnapshotReads(),
      // INV-AUTHZ-350: the operator holds a live platform grant.
      ...liveOperatorGrantReads('operator'),
      profiles: {
        findMany: tenantlessProfileReads().findMany,
        findUnique: jest.fn(async ({ where }: { where: { id: string } }) => ({
          tenant_id: profileTenant[where.id] ?? null,
          organization_id: null,
          status: 'active',
          updated_at: new Date('2026-01-01T00:00:00Z'),
          must_change_password: false,
        })),
      },
      user_roles: {
        findMany: jest.fn(
          async ({
            where,
          }: {
            where: { user_id: string; tenant_id: string | null };
          }) =>
            ROWS.filter(
              (r) =>
                r.user_id === where.user_id && r.tenant_id === where.tenant_id,
            ).map((r) => ({
              role: r.role,
              tenant_id: r.tenant_id,
              organization_id: null,
            })),
        ),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    return new RolesGuard(new Reflector(), prisma as unknown as PrismaService);
  }

  const contextFor = (
    controller: object,
    user: { sub: string; tenant_id?: string },
  ): ExecutionContext =>
    ({
      getHandler: () => SaasRenewalPlatformController.prototype.renew,
      getClass: () => controller,
      switchToHttp: () => ({
        getRequest: () => ({
          user,
          headers: {},
          query: {},
          body: {},
          params: { id: SUB },
        }),
      }),
    }) as unknown as ExecutionContext;

  /** The acceptance anchor's invalid-actor and valid-actor cases. */
  async function acceptance(controller: object): Promise<boolean> {
    const guard = guardWithRows();
    const schoolAdmin = await Promise.resolve(
      guard.canActivate(
        contextFor(controller, { sub: 'school-admin', tenant_id: 'tenant-1' }),
      ),
    )
      .then(() => 'allowed')
      .catch((e: unknown) =>
        e instanceof ForbiddenException ? 'denied' : 'error',
      );
    const operator = await guard
      .canActivate(contextFor(controller, { sub: 'operator' }))
      .catch(() => false);
    return schoolAdmin === 'denied' && operator === true;
  }

  it('BP-BLUEPRINT-0491-AC-001 fails the acceptance when one controlling guard is removed and passes when restored', async () => {
    const inventoried = SAAS_LIFECYCLE_GUARD_INVENTORY.find(
      (g) => g.guard_id === 'G93-RENEW-ACTOR',
    )!;
    expect(inventoried.kind).toBe('actor');
    expect(inventoried.location).toContain(
      'saas-renewal-platform.controller.ts#@Roles(PLATFORM_ADMIN)',
    );
    expect(
      Reflect.getMetadata(ROLES_KEY, SaasRenewalPlatformController),
    ).toEqual([APP_ROLES.PLATFORM_ADMIN]);
    // The handler carries no role override, so the class policy controls it.
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        SaasRenewalPlatformController.prototype.renew,
      ),
    ).toBeUndefined();

    // Mutation: the same route with the actor guard weakened to admit a
    // tenant administrator. Nothing else differs.
    class WeakenedRenewalController {}
    Reflect.defineMetadata(
      ROLES_KEY,
      [APP_ROLES.PLATFORM_ADMIN, APP_ROLES.ADMIN],
      WeakenedRenewalController,
    );

    await expect(acceptance(SaasRenewalPlatformController)).resolves.toBe(true);
    await expect(acceptance(WeakenedRenewalController)).resolves.toBe(false);
    await expect(acceptance(SaasRenewalPlatformController)).resolves.toBe(true);
  });
});
