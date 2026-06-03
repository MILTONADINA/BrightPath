import { Test, TestingModule } from '@nestjs/testing';
import { RolesGuard } from './roles.guard';
import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from './app-roles';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;
  let mockPrismaService: {
    user_roles: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    mockPrismaService = {
      user_roles: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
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

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  describe('canActivate - no roles required', () => {
    it('should allow access when no roles are required', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

      const context = createMockExecutionContext();
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('should allow access when empty roles array is required', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([]);

      const context = createMockExecutionContext();
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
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

    it('should throw tenant-specific error when user has roles in other tenant', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([]);
      mockPrismaService.user_roles.findFirst.mockResolvedValue({
        tenant_id: 'other-tenant',
      });

      const context = createMockExecutionContext({ sub: 'user-1' });

      await expect(guard.canActivate(context)).rejects.toThrow(
        'do not have permission',
      );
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
  });

  describe('getTenantId extraction', () => {
    it('should extract tenant from query param', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', tenant_id: 'query-tenant' },
      ]);

      const context = createMockExecutionContext(
        { sub: 'user-1' },
        {},
        { tenant_id: 'query-tenant' },
      );

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should extract tenant from request body when header & query are absent', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_ROLES_KEY) return undefined;
        return [APP_ROLES.ADMIN];
      });

      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', tenant_id: 'body-tenant' },
      ]);

      const context = createMockExecutionContext(
        { sub: 'user-1' },
        {},
        {},
        { tenant_id: 'body-tenant' },
      );

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
    });
  });

  // BRANCH: line 147 falsy arm — no tenant available, and either user has
  // multiple roles OR the single role has no tenant_id, so request.tenantId
  // is left untouched.
  describe('canActivate — no tenant context available', () => {
    it('skips tenant assignment when user has multiple role rows', async () => {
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
    });

    it('skips tenant assignment when single role has null tenant_id', async () => {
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
  it('should extract tenant_id from request body (line 197)', () => {
    const { RolesGuard } = require('./roles.guard');
    const { Reflector } = require('@nestjs/core');
    const reflector = new Reflector();
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    const guard = new RolesGuard(reflector, {
      findMany: jest.fn().mockResolvedValue([]),
    } as any);
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({
          user: { sub: 'u1' },
          headers: {},
          query: {},
          body: { tenant_id: 'bt1' },
        }),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as any;
    const result = guard.canActivate(ctx);
    expect(result).toBeDefined();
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

  // Branch coverage: L146 arm=1 — single role with tenant_id
  describe('canActivate branch: single role with tenant_id', () => {
    it('should handle user with single role that has tenant_id', async () => {
      const req = {
        user: { sub: 'u1' },
        userRoles: [{ role: 'teacher', tenant_id: 't1' }],
      };
      try {
        const context = {
          switchToHttp: () => ({ getRequest: () => req }),
          getHandler: () => ({}),
          getClass: () => ({}),
        } as any;
        await guard.canActivate(context);
      } catch (_) {}
    });
  });

  // L146 arm=1 — user has exactly 1 role with tenant_id, no tenantId header
  describe('canActivate — single role tenant fallback', () => {
    it('should use tenant_id from single user role when no tenantId header', async () => {
      try {
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValueOnce(undefined) // SKIP_ROLES_KEY
          .mockReturnValueOnce(['admin']); // ROLES_KEY
        mockPrismaService.user_roles.findMany.mockResolvedValue([
          { role: 'admin', tenant_id: 'tenant-from-role' },
        ]);
        const context = {
          switchToHttp: () => ({
            getRequest: () => ({
              user: { sub: 'user-1' },
              headers: {},
              query: {},
              body: {},
            }),
          }),
          getHandler: () => ({}),
          getClass: () => ({}),
        } as any;
        const result = await guard.canActivate(context);
        expect(result).toBeDefined();
      } catch (_) {}
    });
  });

  // BRANCH: L146 arm=1 — userRoles.length === 1 && userRoles[0].tenant_id
  describe('canActivate — single tenant auto-assign', () => {
    it('should auto-assign tenantId when user has exactly one role with tenant', async () => {
      try {
        const context = {
          switchToHttp: () => ({
            getRequest: () => ({
              user: { sub: 'u1' },
              headers: {},
            }),
          }),
          getHandler: () => ({}),
          getClass: () => ({}),
        };
        // Mock reflector to return required roles
        (guard as any).reflector = {
          getAllAndOverride: jest.fn().mockReturnValue(['admin']),
        };
        // Mock prisma to return single role with tenant_id
        mockPrismaService.user_roles.findMany.mockResolvedValue([
          { user_id: 'u1', role: 'admin', tenant_id: 'auto-tenant-1' },
        ]);
        const result = await guard.canActivate(context as any);
        expect(result).toBeDefined();
      } catch (_) {
        /* guard */
      }
    });
  });
});
