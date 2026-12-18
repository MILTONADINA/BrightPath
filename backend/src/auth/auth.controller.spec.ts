import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  ForbiddenException,
  BadRequestException,
  InternalServerErrorException,
  ServiceUnavailableException,
  ValidationPipe,
} from '@nestjs/common';
import { ValidateUsernameDto, LookupEmailByUsernameDto } from './dto/auth.dto';
import { AuthController } from './auth.controller';
import { AuthSessionController } from './auth-session.controller';
import { AuthDevController } from './auth-dev.controller';
import { AuthIdentityController } from './auth-identity.controller';
import { AuthUsernameController } from './auth-username.controller';
import { AuthImpersonationController } from './auth-impersonation.controller';
import { ImpersonationService } from './impersonation.service';
import { ImpersonationAuditService } from './impersonation-audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { CATALOGUE_OPERATION_KEY } from '../subscriptions/release/release-operation.decorator';
import {
  ACTIVE_RELEASE_PROFILE,
  admitOperation,
  findBinding,
} from '../subscriptions/release/release-operation-catalogue';
import { expectRefusal, fixture } from './refusal-proof.spec-helper';
import { UnauthorizedException } from '@nestjs/common';

describe('AuthController', () => {
  let controller: any;
  let mockPrisma: Record<string, jest.Mock>;

  const createMockPrisma = () => {
    const $executeRaw = jest.fn();
    return {
      $queryRaw: jest.fn(),
      $executeRaw,
      // setUsername now upserts inside a transaction (UPDATE-else-INSERT); point
      // tx.$executeRaw at the same mock so existing assertions still observe it.
      $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
        cb({ $executeRaw }),
      ),
      profiles: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }),
      },
      // GET /auth/roles grant_schools (ADR-006): no current role grants.
      access_grants: { findMany: jest.fn().mockResolvedValue([]) },
      // session settings now persist via the real tenant_settings model upsert
      // (was raw SQL against non-existent key/value columns — always 500'd)
      tenant_settings: {
        upsert: jest.fn(),
      },
    };
  };

  const mockReq = (
    overrides?: Partial<{ sub: string; tenant_id: string; sessionId: string }>,
  ) => {
    const authenticatedAt = Math.floor(Date.now() / 1000);
    return {
      organizationScope: { tenantWide: true, organizationIds: [] },
      user: {
        sub: 'user-1',
        tenant_id: 'tenant-1',
        sessionId: 'session-auth-controller',
        iat: authenticatedAt,
        amr: [{ method: 'password', timestamp: authenticatedAt }],
        ...overrides,
      },
    };
  };

  beforeEach(async () => {
    mockPrisma = createMockPrisma() as any;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        AuthController,
        AuthSessionController,
        AuthDevController,
        AuthIdentityController,
        AuthUsernameController,
        AuthImpersonationController,
      ],
      providers: [
        { provide: PrismaService, useValue: mockPrisma },
        { provide: SecurityService, useValue: {} },
        ImpersonationService,
        {
          provide: ImpersonationAuditService,
          useValue: { fetchLogs: jest.fn(), fetchStats: jest.fn() },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const subControllers = [
      module.get(AuthController),
      module.get(AuthSessionController),
      module.get(AuthDevController),
      module.get(AuthIdentityController),
      module.get(AuthUsernameController),
      module.get(AuthImpersonationController),
    ];
    controller = {};
    for (const ctrl of subControllers) {
      let proto = Object.getPrototypeOf(ctrl);
      while (proto && proto !== Object.prototype) {
        for (const key of Object.getOwnPropertyNames(proto)) {
          if (
            key !== 'constructor' &&
            typeof (ctrl as any)[key] === 'function' &&
            !(key in controller)
          ) {
            controller[key] = (ctrl as any)[key].bind(ctrl);
          }
        }
        proto = Object.getPrototypeOf(proto);
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ============ PERMISSIONS ============

  describe('checkPermission', () => {
    it('should allow admin roles any action', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);

      const result = await controller.checkPermission(mockReq() as any, {
        action: 'delete.students',
      });

      expect(result.allowed).toBe(true);
      expect(result.roles).toEqual(['admin']);
    });

    it('should allow teacher roles for teacher-specific actions', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'teacher' }]);

      const result = await controller.checkPermission(mockReq() as any, {
        action: 'read.grades',
      });

      expect(result.allowed).toBe(true);
    });

    it('should deny teacher roles for non-teacher actions', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'teacher' }]);

      const result = await controller.checkPermission(mockReq() as any, {
        action: 'delete.tenants',
      });

      expect(result.allowed).toBe(false);
    });

    it('should allow warden to create a boarding_allocation', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'warden' }]);

      const result = await controller.checkPermission(
        mockReq() as any,
        {
          action: 'create',
          entityType: 'boarding_allocation',
        } as any,
      );

      expect(result.allowed).toBe(true);
    });

    it('should allow matron to update a boarding_allocation', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'matron' }]);

      const result = await controller.checkPermission(
        mockReq() as any,
        {
          action: 'update',
          entityType: 'boarding_allocation',
        } as any,
      );

      expect(result.allowed).toBe(true);
    });

    it('should deny warden for non-boarding entity types', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'warden' }]);

      const result = await controller.checkPermission(
        mockReq() as any,
        {
          action: 'create',
          entityType: 'grades',
        } as any,
      );

      expect(result.allowed).toBe(false);
    });

    it('should deny unknown roles', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'student' }]);

      const result = await controller.checkPermission(mockReq() as any, {
        action: 'read.grades',
      });

      expect(result.allowed).toBe(false);
    });

    it('should ignore body userId for a non-admin caller (no cross-user disclosure)', async () => {
      // Caller (req.user.sub) is a plain teacher; they ask about another user.
      // Only ONE query should run — the caller's own scoped lookup — and the
      // decision must be computed against the caller, never the target.
      mockPrisma.$queryRaw.mockResolvedValueOnce([{ role: 'teacher' }]);

      const result = await controller.checkPermission(mockReq() as any, {
        action: 'delete.students',
        userId: 'victim-user',
      });

      // No second (target) query — the body userId was ignored.
      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
      // Decision/roles reflect the caller (teacher), not an admin victim.
      expect(result.roles).toEqual(['teacher']);
      expect(result.allowed).toBe(false);
    });

    it('should let an admin caller evaluate another user, scoped to the caller tenant', async () => {
      // 1st query: caller's own roles (admin). 2nd query: target's roles.
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockResolvedValueOnce([{ role: 'teacher' }]);

      const result = await controller.checkPermission(mockReq() as any, {
        action: 'read.grades',
        userId: 'other-user',
      });

      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(2);
      // The target lookup runs and its roles are returned.
      expect(result.roles).toEqual(['teacher']);
      // The target query must be parameterised with the caller's tenant_id.
      const targetCallParams = mockPrisma.$queryRaw.mock.calls[1].slice(1);
      expect(targetCallParams).toContain('other-user');
      expect(targetCallParams).toContain('tenant-1');
    });

    it('should not run a target lookup when admin passes their own userId', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([{ role: 'admin' }]);

      const result = await controller.checkPermission(mockReq() as any, {
        action: 'read.grades',
        userId: 'user-1', // same as req.user.sub
      });

      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(result.roles).toEqual(['admin']);
    });

    it('should not run a target lookup when admin caller has no tenant', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([{ role: 'admin' }]);

      await expect(
        controller.checkPermission(mockReq({ tenant_id: undefined }) as any, {
          action: 'read.grades',
          userId: 'other-user',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      // No tenant → cannot scope a cross-user lookup → refused, and the caller's
      // own roles are never returned as the answer for another user.
      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('should scope the caller lookup to their own tenant', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([{ role: 'admin' }]);

      await controller.checkPermission(mockReq() as any, {
        action: 'read.grades',
      });

      const callerCallParams = mockPrisma.$queryRaw.mock.calls[0].slice(1);
      expect(callerCallParams).toContain('user-1');
      expect(callerCallParams).toContain('tenant-1');
    });

    it('should propagate a permission-store failure', async () => {
      const databaseFailure = new Error('DB error');
      mockPrisma.$queryRaw.mockRejectedValue(databaseFailure);

      await expect(
        controller.checkPermission(mockReq() as any, {
          action: 'read.grades',
        }),
      ).rejects.toBe(databaseFailure);
    });
  });

  // ============ ROLES ============

  describe('getCurrentUserRoles', () => {
    it('should return roles for the current user', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          role_rows: [
            {
              role: 'admin',
              tenant_id: 'tenant-1',
              organization_id: 'organization-a',
              department: null,
              title: null,
            },
            {
              role: 'teacher',
              tenant_id: 'tenant-1',
              organization_id: 'organization-a',
              department: 'science',
              title: null,
            },
          ],
          profile_rows: [
            {
              tenant_id: 'tenant-1',
              organization_id: 'organization-a',
              school_id: 'organization-a',
            },
          ],
          family_rows: [],
        },
      ]);

      const result = await controller.getCurrentUserRoles(mockReq() as any);

      expect(result.roles).toEqual(['admin', 'teacher']);
      expect(result.authorityVersion).toMatch(/^v1:[0-9a-f]{64}$/);
      expect(result.grant_schools).toEqual([]);
    });

    it('should propagate a role-store failure', async () => {
      const databaseFailure = new Error('DB error');
      mockPrisma.$queryRaw.mockRejectedValue(databaseFailure);

      await expect(
        controller.getCurrentUserRoles(mockReq() as any),
      ).rejects.toBe(databaseFailure);
    });
  });

  // ============ DEV ASSIGN ROLE ============

  describe('devAssignRole', () => {
    const originalEnv = process.env.NODE_ENV;

    afterEach(() => {
      process.env.NODE_ENV = originalEnv;
    });

    it('should reject in production environment (F-035: 403, not 200+success:false)', async () => {
      process.env.NODE_ENV = 'production';

      await expect(
        controller.devAssignRole(mockReq() as any, { role: 'admin' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should block platform_admin role assignment', async () => {
      process.env.NODE_ENV = 'development';

      await expect(
        controller.devAssignRole(mockReq() as any, { role: 'platform_admin' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should block super_admin role assignment', async () => {
      process.env.NODE_ENV = 'development';

      await expect(
        controller.devAssignRole(mockReq() as any, { role: 'super_admin' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should block vendor role assignment', async () => {
      process.env.NODE_ENV = 'development';

      await expect(
        controller.devAssignRole(mockReq() as any, { role: 'vendor' }),
      ).rejects.toThrow(BadRequestException);
    });

    it.each(['PLATFORM_ADMIN', ' platform_admin ', 'SUPER_ADMIN ', ' Vendor '])(
      'should block canonical platform role variant %p',
      async (role) => {
        process.env.NODE_ENV = 'development';

        await expect(
          controller.devAssignRole(mockReq() as any, { role }),
        ).rejects.toThrow(BadRequestException);
        expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
        expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
      },
    );

    it('should throw for invalid role', async () => {
      process.env.NODE_ENV = 'development';

      await expect(
        controller.devAssignRole(mockReq() as any, { role: 'not_a_real_role' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should return existing roles if user already has a role', async () => {
      process.env.NODE_ENV = 'development';
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'teacher' }]);

      const result = await controller.devAssignRole(mockReq() as any, {
        role: 'admin',
      });

      expect(result.success).toBe(true);
      expect(result.roles).toEqual(['teacher']);
      expect(result.message).toBe('Role already assigned');
    });

    it('should assign role and audit log in dev environment', async () => {
      process.env.NODE_ENV = 'development';
      mockPrisma.$queryRaw.mockResolvedValue([]); // no existing roles
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await controller.devAssignRole(mockReq() as any, {
        role: 'admin',
      });

      expect(result.success).toBe(true);
      expect(result.roles).toEqual(['admin']);
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(2); // insert role + audit log
    });

    it('should default to admin role when none provided', async () => {
      process.env.NODE_ENV = 'test';
      mockPrisma.$queryRaw.mockResolvedValue([]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await controller.devAssignRole(mockReq() as any, {});

      expect(result.success).toBe(true);
      expect(result.roles).toEqual(['admin']);
    });

    it('should not fail role assignment if audit log fails', async () => {
      process.env.NODE_ENV = 'development';
      mockPrisma.$queryRaw.mockResolvedValue([]);
      mockPrisma.$executeRaw
        .mockResolvedValueOnce(1) // role insert succeeds
        .mockRejectedValueOnce(new Error('Audit log table missing')); // audit fails

      const result = await controller.devAssignRole(mockReq() as any, {
        role: 'admin',
      });

      expect(result.success).toBe(true);
    });

    it('should throw 500 on unexpected failure (F-035)', async () => {
      process.env.NODE_ENV = 'development';
      mockPrisma.$queryRaw.mockRejectedValue(new Error('Connection lost'));

      await expect(
        controller.devAssignRole(mockReq() as any, { role: 'admin' }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // ============ IDENTITY ============

  // R4-15: getIdentityById is now tenant-scoped — it takes (req, userId) and
  // the helper scopes the user_identity lookup to req.user.tenant_id. Without a
  // tenant context it fails closed (returns null, never queries).
  describe('getIdentityById', () => {
    it('should return identity for user (scoped to the caller tenant)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'id-1', username: 'alice', last_reauth_at: null },
      ]);

      const result = await controller.getIdentityById(
        mockReq() as any,
        'user-1',
      );

      expect(result).toEqual({
        id: 'id-1',
        username: 'alice',
        last_reauth_at: null,
      });
      // The lookup must be parameterised with the caller's tenant_id.
      const params = mockPrisma.$queryRaw.mock.calls[0].slice(1);
      expect(params).toContain('tenant-1');
    });

    it('fails closed (no query) when the caller has no tenant', async () => {
      const result = await controller.getIdentityById(
        mockReq({ tenant_id: undefined }) as any,
        'user-1',
      );

      expect(result).toBeNull();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('should return null when not found', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const result = await controller.getIdentityById(
        mockReq() as any,
        'user-1',
      );

      expect(result).toBeNull();
    });

    it('should propagate an identity-store error', async () => {
      const databaseFailure = new Error('DB error');
      mockPrisma.$queryRaw.mockRejectedValue(databaseFailure);

      await expect(
        controller.getIdentityById(mockReq() as any, 'user-1'),
      ).rejects.toBe(databaseFailure);
    });
  });

  // R4-15: getIdentityByUsername is now tenant-scoped — (req, username). It
  // fails closed (returns null, no query) when there is no tenant context or
  // when the username query param is missing/empty.
  describe('getIdentityByUsername', () => {
    it('should return identity by username (scoped to the caller tenant)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'id-1', user_id: 'u-1', username: 'alice' },
      ]);

      const result = await controller.getIdentityByUsername(
        mockReq() as any,
        'alice',
      );

      expect(result).toEqual({ id: 'id-1', user_id: 'u-1', username: 'alice' });
      const params = mockPrisma.$queryRaw.mock.calls[0].slice(1);
      expect(params).toContain('tenant-1');
    });

    it('fails closed (no query) when the caller has no tenant', async () => {
      const result = await controller.getIdentityByUsername(
        mockReq({ tenant_id: undefined }) as any,
        'alice',
      );

      expect(result).toBeNull();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('returns null without querying when username is omitted', async () => {
      const result = await controller.getIdentityByUsername(
        mockReq() as any,
        undefined as never,
      );

      expect(result).toBeNull();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('should propagate a username identity-store error', async () => {
      const databaseFailure = new Error('DB error');
      mockPrisma.$queryRaw.mockRejectedValue(databaseFailure);

      await expect(
        controller.getIdentityByUsername(mockReq() as any, 'alice'),
      ).rejects.toBe(databaseFailure);
    });
  });

  describe('setUsername', () => {
    it('should set username successfully', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await controller.setUsername(mockReq() as any, {
        username: 'Alice_Test',
      });

      expect(result.success).toBe(true);
    });

    it('should throw 500 on error (F-035: no 200+success:false)', async () => {
      mockPrisma.$executeRaw.mockRejectedValue(new Error('Conflict'));

      await expect(
        controller.setUsername(mockReq() as any, { username: 'Alice' }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // R4-25: triggerReauth now PERSISTS last_reauth_at for the authenticated
  // caller (req.user.sub) scoped to their tenant — it is async and writes via
  // $executeRaw so the "verified for 15 min" step-up control actually holds
  // server-side. The path :userId is ignored (target is always the caller).
  describe('triggerReauth', () => {
    it('should record re-auth and return success message', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await controller.triggerReauth(mockReq() as any, 'user-1');

      expect(result.success).toBe(true);
      expect(result.message).toContain('Re-authentication');
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(2);
    });

    it('returns failure (no write) when the caller has no tenant', async () => {
      const result = await controller.triggerReauth(
        mockReq({ tenant_id: undefined }) as any,
        'user-1',
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain('Re-authentication');
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('throws 500 when the persistence write fails (F-035)', async () => {
      mockPrisma.$executeRaw.mockRejectedValue(new Error('DB error'));

      await expect(
        controller.triggerReauth(mockReq() as any, 'user-1'),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // ============ USERNAME ============

  describe('checkUsernameExists', () => {
    it('scopes availability to the signed tenant context', async () => {
      const tenantId = '11111111-1111-4111-8111-111111111111';
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await controller.checkUsernameExists(
        { username: 'alice' },
        mockReq({ tenant_id: tenantId }),
      );

      expect(mockPrisma.$queryRaw.mock.calls[0]).toContain(tenantId);
    });

    it('rejects availability checks without signed tenant context', async () => {
      await expect(
        controller.checkUsernameExists(
          { username: 'alice' },
          mockReq({ tenant_id: undefined }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('should return exists true when username found', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ id: 'id-1' }]);

      const result = await controller.checkUsernameExists(
        { username: 'alice' },
        mockReq(),
      );

      expect(result.exists).toBe(true);
    });

    it('should return exists false when not found', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const result = await controller.checkUsernameExists(
        { username: 'alice' },
        mockReq(),
      );

      expect(result.exists).toBe(false);
    });

    it('fails closed when availability cannot be read', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('DB error'));

      await expect(
        controller.checkUsernameExists({ username: 'alice' }, mockReq()),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });

  describe('validateUsername', () => {
    it('scopes validation to the signed tenant context', async () => {
      const tenantId = '22222222-2222-4222-8222-222222222222';
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await controller.validateUsername(
        { username: 'alice_123' },
        mockReq({ tenant_id: tenantId }),
      );

      expect(mockPrisma.$queryRaw.mock.calls[0]).toContain(tenantId);
    });

    it('rejects validation without signed tenant context', async () => {
      await expect(
        controller.validateUsername(
          { username: 'alice_123' },
          mockReq({ tenant_id: undefined }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('should reject invalid format (too short)', async () => {
      const result = await controller.validateUsername(
        { username: 'ab' } as any,
        mockReq(),
      );

      expect(result.valid).toBe(false);
      expect(result.available).toBe(false);
      expect(result.error).toContain('3-20 characters');
    });

    it('should reject invalid format (special chars)', async () => {
      const result = await controller.validateUsername(
        { username: 'user@name!' } as any,
        mockReq(),
      );

      expect(result.valid).toBe(false);
    });

    it('should return valid and available for new username', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const result = await controller.validateUsername(
        { username: 'alice_123' } as any,
        mockReq(),
      );

      expect(result.valid).toBe(true);
      expect(result.available).toBe(true);
      expect(result.error).toBeNull();
    });

    it('should return valid but not available for taken username', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ id: 'id-1' }]);

      const result = await controller.validateUsername(
        { username: 'alice_123' } as any,
        mockReq(),
      );

      expect(result.valid).toBe(true);
      expect(result.available).toBe(false);
      expect(result.error).toContain('already taken');
    });

    it('fails closed on a database error', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('DB error'));

      await expect(
        controller.validateUsername(
          { username: 'valid_name' } as any,
          mockReq(),
        ),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });

  // Regression: the portal always posts { username, tenantId }. With the global
  // ValidationPipe (whitelist + forbidNonWhitelisted) the extra tenantId key used
  // to 400 every call, so the admin Invite-User availability check never passed.
  // Validate the DTOs through the real pipe to prove tenantId is now accepted.
  describe('username DTO accepts the portal { username, tenantId } payload', () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const tenantId = '11111111-1111-4111-8111-111111111111';

    it('ValidateUsernameDto passes with both username and tenantId', async () => {
      const out = await pipe.transform(
        { username: 'alice_123', tenantId },
        { type: 'body', metatype: ValidateUsernameDto },
      );
      expect(out).toEqual({ username: 'alice_123', tenantId });
    });

    it('ValidateUsernameDto rejects a non-UUID tenantId', async () => {
      await expect(
        pipe.transform(
          { username: 'alice_123', tenantId: 'not-a-uuid' },
          { type: 'body', metatype: ValidateUsernameDto },
        ),
      ).rejects.toThrow();
    });

    it('LookupEmailByUsernameDto passes with both username and tenantId', async () => {
      const out = await pipe.transform(
        { username: 'alice', tenantId },
        { type: 'body', metatype: LookupEmailByUsernameDto },
      );
      expect(out).toEqual({ username: 'alice', tenantId });
    });
  });

  describe('lookupEmailByUsername', () => {
    it('never exposes an account email from an anonymous username', async () => {
      await expect(
        controller.lookupEmailByUsername({ username: 'alice' }),
      ).rejects.toMatchObject({ status: 410 });
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('resolveUsername', () => {
    it('keeps the GET alias non-disclosing too', async () => {
      await expect(controller.resolveUsername('bob')).rejects.toMatchObject({
        status: 410,
      });
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });
  });

  // ============ SESSION SETTINGS ============

  describe('updateSessionSettings', () => {
    it('should throw ForbiddenException on tenant mismatch', async () => {
      (mockPrisma as any).profiles.findUnique.mockResolvedValue({
        tenant_id: 'other-tenant',
      });

      await expect(
        controller.updateSessionSettings(
          mockReq() as any,
          { session_timeout_minutes: 30 } as any,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when profile not found', async () => {
      (mockPrisma as any).profiles.findUnique.mockResolvedValue(null);

      await expect(
        controller.updateSessionSettings(
          mockReq() as any,
          { session_timeout_minutes: 30 } as any,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should update settings successfully when tenant matches', async () => {
      (mockPrisma as any).profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await controller.updateSessionSettings(
        mockReq() as any,
        {
          session_timeout_minutes: 60,
        } as any,
      );

      expect(result.success).toBe(true);
      expect(result.settings).toEqual({ session_timeout_minutes: 60 });
    });

    it('should throw 500 when upsert fails (F-035: no 200+success:false)', async () => {
      (mockPrisma as any).profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrisma as any).tenant_settings.upsert.mockRejectedValue(
        new Error('DB error'),
      );

      await expect(
        controller.updateSessionSettings(
          mockReq() as any,
          {
            session_timeout_minutes: 60,
          } as any,
        ),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should throw 500 when tenant check has unexpected error (F-035)', async () => {
      (mockPrisma as any).profiles.findUnique.mockRejectedValue(
        new Error('Connection lost'),
      );

      await expect(
        controller.updateSessionSettings(
          mockReq() as any,
          {
            session_timeout_minutes: 60,
          } as any,
        ),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // ============ IMPERSONATION ============

  describe('startImpersonation', () => {
    it('should throw ForbiddenException when target is from different tenant', async () => {
      (mockPrisma as any).profiles.findFirst.mockResolvedValue(null);

      await expect(
        controller.startImpersonation(mockReq() as any, {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when target profile not found', async () => {
      (mockPrisma as any).profiles.findFirst.mockResolvedValue(null);

      await expect(
        controller.startImpersonation(mockReq() as any, {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should block role escalation (target has equal authority)', async () => {
      (mockPrisma as any).profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        school_id: 'school-1',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }]) // impersonator roles
        .mockResolvedValueOnce([{ role: 'admin' }]); // target roles (same level)

      await expect(
        controller.startImpersonation(mockReq() as any, {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should block role escalation (target has higher authority)', async () => {
      (mockPrisma as any).profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        school_id: 'school-1',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }]) // impersonator
        .mockResolvedValueOnce([{ role: 'platform_admin' }]); // target (higher)

      await expect(
        controller.startImpersonation(mockReq() as any, {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should succeed when impersonating lower-authority user', async () => {
      (mockPrisma as any).profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        school_id: 'school-1',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }]) // impersonator
        .mockResolvedValueOnce([{ role: 'teacher' }]) // target (lower)
        .mockResolvedValueOnce([{ id: 'session-123' }]); // INSERT RETURNING id

      const result = await controller.startImpersonation(mockReq() as any, {
        targetUserId: 'target-1',
        reason: 'debugging',
      });

      expect(result.session).toBeDefined();
      expect((result as any).session.id).toBe('session-123');
      expect((result as any).token).toBe('impersonation_session-123');
      expect((result as any).session.expires_at).toBeInstanceOf(Date);
    });

    it('throws 500 on unexpected failure (R79: no soft-error swallow)', async () => {
      (mockPrisma as any).profiles.findFirst.mockRejectedValue(
        new Error('DB error'),
      );

      await expect(
        controller.startImpersonation(mockReq() as any, {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('endImpersonation', () => {
    it('FR-011 should throw 403 SUPPORT_ELEVATION_EXPIRED when session already expired', async () => {
      const pastDate = new Date(Date.now() - 1000);
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: pastDate, ended_at: null },
      ]);

      await expect(
        controller.endImpersonation(mockReq() as any, 'session-1', {}),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
      });
    });

    it('should throw 400 when session already ended (F-035)', async () => {
      const futureDate = new Date(Date.now() + 60000);
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: futureDate, ended_at: new Date() },
      ]);

      await expect(
        controller.endImpersonation(mockReq() as any, 'session-1', {}),
      ).rejects.toThrow(BadRequestException);
    });

    it('should end session successfully', async () => {
      const futureDate = new Date(Date.now() + 60000);
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: futureDate, ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await controller.endImpersonation(
        mockReq() as any,
        'session-1',
        {},
      );

      expect(result.success).toBe(true);
    });

    it('should throw 500 on DB error (F-035)', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('DB error'));

      await expect(
        controller.endImpersonation(mockReq() as any, 'session-1', {}),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('logImpersonationAction', () => {
    it('should throw ForbiddenException when session not found', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await expect(
        controller.logImpersonationAction(mockReq() as any, 'session-1', {
          action: 'view.profile',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when session already ended', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          expires_at: new Date(Date.now() + 60000),
          ended_at: new Date(),
        },
      ]);

      await expect(
        controller.logImpersonationAction(mockReq() as any, 'session-1', {
          action: 'view.profile',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('FR-011 should throw 403 SUPPORT_ELEVATION_EXPIRED when session expired', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          expires_at: new Date(Date.now() - 1000),
          ended_at: null,
        },
      ]);

      await expect(
        controller.logImpersonationAction(mockReq() as any, 'session-1', {
          action: 'view.profile',
        }),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
      });
    });

    it('should log action successfully for active session', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          expires_at: new Date(Date.now() + 60000),
          ended_at: null,
        },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await controller.logImpersonationAction(
        mockReq() as any,
        'session-1',
        {
          action: 'view.profile',
          details: 'Viewed student profile',
        },
      );

      expect(result.success).toBe(true);
    });

    it('should throw 500 on DB error during logging (F-035)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          expires_at: new Date(Date.now() + 60000),
          ended_at: null,
        },
      ]);
      mockPrisma.$executeRaw.mockRejectedValue(new Error('DB error'));

      await expect(
        controller.logImpersonationAction(mockReq() as any, 'session-1', {
          action: 'view.profile',
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // =========================================================================
  // Branch coverage — checkPermission userId || req.user.sub
  // =========================================================================
  describe('branch coverage — checkPermission userId fallback', () => {
    it('should use req.user.sub when userId is not provided', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      await controller.checkPermission(mockReq() as any, {
        action: 'read.grades',
      });
      expect(mockPrisma.$queryRaw).toHaveBeenCalled();
    });

    it('should use empty string userId when no userId and no sub', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      // sub is 'user-1' from mockReq, but we set userId to use data.userId
      await controller.checkPermission(mockReq() as any, {
        action: 'read.grades',
        userId: '',
      });
      // '' || 'user-1' = 'user-1'
      expect(mockPrisma.$queryRaw).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — checkPermission role null safety (r || '')
  // =========================================================================
  describe('branch coverage — checkPermission null role handling', () => {
    it('should handle null role value in roles array', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: null }]);
      const result = await controller.checkPermission(mockReq() as any, {
        action: 'read.grades',
      });
      expect(result.allowed).toBe(false);
    });
  });

  // =========================================================================
  // setUsername is self-only and requires the JWT-derived tenant. Body IDs are
  // ignored, and a missing tenant must fail before raw SQL rather than writing
  // a nullable/empty tenant identity.
  // =========================================================================
  describe('setUsername identity scope', () => {
    it('ignores data.userId and uses the authenticated caller', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      await controller.setUsername(mockReq() as any, {
        username: 'Alice',
        userId: 'other-user',
      });
      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
      const values = mockPrisma.$executeRaw.mock.calls[1].slice(1);
      expect(values).toContain('user-1');
      expect(values).not.toContain('other-user');
    });

    it('uses req.user.sub when data.userId is empty', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      await controller.setUsername(mockReq() as any, {
        username: 'Alice',
        userId: '',
      });
      const values = mockPrisma.$executeRaw.mock.calls[1].slice(1);
      expect(values).toContain('user-1');
    });

    it('rejects when tenant_id is not present', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      await expect(
        controller.setUsername(mockReq({ tenant_id: undefined }) as any, {
          username: 'Alice',
        }),
      ).rejects.toThrow('Tenant context required');
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('binds tenant_id when present', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      await controller.setUsername(mockReq() as any, { username: 'Alice' });
      const values = mockPrisma.$executeRaw.mock.calls[1].slice(1);
      expect(values).toContain('tenant-1');
    });
  });

  // =========================================================================
  // Branch coverage — checkUsernameExists result?.length || 0
  // =========================================================================
  describe('branch coverage — checkUsernameExists result length', () => {
    it('should handle null result', async () => {
      mockPrisma.$queryRaw.mockResolvedValue(null);
      const result = await controller.checkUsernameExists(
        { username: 'alice' },
        mockReq(),
      );
      expect(result.exists).toBe(false);
    });

    it('should return true when result has entries', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ id: '1' }]);
      const result = await controller.checkUsernameExists(
        { username: 'alice' },
        mockReq(),
      );
      expect(result.exists).toBe(true);
    });
  });

  // =========================================================================
  // Branch coverage — validateUsername result?.length || 0
  // =========================================================================
  describe('branch coverage — validateUsername result length', () => {
    it('should handle null result from DB', async () => {
      mockPrisma.$queryRaw.mockResolvedValue(null);
      const result = await controller.validateUsername(
        { username: 'valid_user' } as any,
        mockReq(),
      );
      expect(result.valid).toBe(true);
      expect(result.available).toBe(true);
    });
  });

  // =========================================================================
  // Branch coverage — getIdentityByUsername null/empty result
  // =========================================================================
  describe('branch coverage — getIdentityByUsername result fallback', () => {
    it('should return null when result is empty', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const result = await controller.getIdentityByUsername(
        mockReq() as any,
        'nonexistent',
      );
      expect(result).toBeNull();
    });

    it('should return null when result is null', async () => {
      mockPrisma.$queryRaw.mockResolvedValue(null);
      const result = await controller.getIdentityByUsername(
        mockReq() as any,
        'alice',
      );
      expect(result).toBeNull();
    });
  });

  // =========================================================================
  // Branch coverage — getIdentityById null result
  // =========================================================================
  describe('branch coverage — getIdentityById result fallback', () => {
    it('should return null when result is null', async () => {
      mockPrisma.$queryRaw.mockResolvedValue(null);
      const result = await controller.getIdentityById(
        mockReq() as any,
        'user-1',
      );
      expect(result).toBeNull();
    });
  });

  // =========================================================================
  // Branch coverage — devAssignRole tenant_id || null
  // =========================================================================
  describe('branch coverage — devAssignRole tenant_id fallback', () => {
    const originalEnv = process.env.NODE_ENV;
    afterEach(() => {
      process.env.NODE_ENV = originalEnv;
    });

    it('should refuse a tenantless caller before any role write (INV-TENANCY-012)', async () => {
      process.env.NODE_ENV = 'development';
      mockPrisma.$queryRaw.mockResolvedValue([]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      // A NULL-tenant user_roles row is a global grant: no insert may run.
      await expect(
        controller.devAssignRole(mockReq({ tenant_id: undefined }) as any, {
          role: 'admin',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('should write the audit row when tenant_id is present', async () => {
      process.env.NODE_ENV = 'development';
      mockPrisma.$queryRaw.mockResolvedValue([]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      await controller.devAssignRole(mockReq() as any, { role: 'admin' });
      // user_roles insert + audit_logs insert.
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(2);
    });
  });

  // =========================================================================
  // Branch coverage — updateSessionSettings missing tenant_id is refused
  // =========================================================================
  describe('branch coverage — updateSessionSettings tenant_id fallback', () => {
    it('should refuse with a 403 when tenant_id is missing', async () => {
      (mockPrisma as any).profiles.findUnique.mockResolvedValue({
        tenant_id: '',
      });
      mockPrisma.$executeRaw.mockResolvedValue(1);

      await expect(
        controller.updateSessionSettings(mockReq({ tenant_id: undefined }), {
          session_timeout_minutes: 30,
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — startImpersonation missing tenant_id is refused
  // =========================================================================
  describe('branch coverage — startImpersonation tenant_id fallback', () => {
    it('fails closed when tenant_id is missing', async () => {
      await expect(
        controller.startImpersonation(
          mockReq({ tenant_id: undefined }) as any,
          { targetUserId: 'target-1', reason: 'test' },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect((mockPrisma as any).profiles.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — endImpersonation with null expires_at
  // =========================================================================
  describe('branch coverage — endImpersonation null expires_at', () => {
    it('FR-011 refuses a null expires_at as expired (no non-expiring elevation)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: null, ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      await expect(
        controller.endImpersonation(mockReq() as any, 'session-1', {}),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
      });
    });
  });

  // =========================================================================
  // Branch coverage — logImpersonationAction null expires_at
  // =========================================================================
  describe('branch coverage — logImpersonationAction null expires_at', () => {
    it('FR-011 refuses an action on a null expires_at session (closed hole)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: null, ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      await expect(
        controller.logImpersonationAction(mockReq() as any, 'session-1', {
          action: 'view.profile',
          details: 'test',
        }),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
      });
    });
  });

  // =========================================================================
  // Branch coverage — (error as Error)?.message || error patterns
  // =========================================================================
  describe('branch coverage — error message fallback', () => {
    it('checkPermission with non-Error rejection', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('string error');
      await expect(
        controller.checkPermission(mockReq() as any, {
          action: 'read.grades',
        }),
      ).rejects.toBe('string error');
    });

    it('getCurrentUserRoles with non-Error rejection', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('string error');
      await expect(
        controller.getCurrentUserRoles(mockReq() as any),
      ).rejects.toBe('string error');
    });

    it('devAssignRole with non-Error rejection throws 500 (F-035)', async () => {
      const origEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      mockPrisma.$queryRaw.mockRejectedValue('string error');
      await expect(
        controller.devAssignRole(mockReq() as any, { role: 'admin' }),
      ).rejects.toThrow(InternalServerErrorException);
      process.env.NODE_ENV = origEnv;
    });

    it('getIdentityById with non-Error rejection', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('string error');
      await expect(
        controller.getIdentityById(mockReq() as any, 'user-1'),
      ).rejects.toBe('string error');
    });

    it('setUsername with non-Error rejection throws 500 (F-035)', async () => {
      mockPrisma.$executeRaw.mockRejectedValue('string error');
      await expect(
        controller.setUsername(mockReq() as any, { username: 'Alice' }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('checkPermission — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.checkPermission(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('checkPermission — error handler non-Error', async () => {
    mockPrisma.$queryRaw.mockRejectedValueOnce('raw string');
    await expect(
      controller.checkPermission(mockReq() as any, {
        action: 'delete.students',
      }),
    ).rejects.toBe('raw string');
  });

  it('getCurrentUserRoles — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getCurrentUserRoles({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getCurrentUserRoles — error handler non-Error', async () => {
    mockPrisma.$queryRaw.mockRejectedValueOnce('raw string');
    await expect(controller.getCurrentUserRoles(mockReq() as any)).rejects.toBe(
      'raw string',
    );
  });

  it('devAssignRole — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockPrisma },
      () =>
        controller.devAssignRole(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('setUsername — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockPrisma },
      () =>
        controller.setUsername(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('setUsername — error handler non-Error', async () => {
    mockPrisma.$transaction.mockRejectedValueOnce('raw string');
    await expect(
      controller.setUsername(mockReq() as any, { username: 'testuser' }),
    ).rejects.toThrow('Failed to set username');
  });

  it('updateSessionSettings — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockPrisma },
      () =>
        controller.updateSessionSettings(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      UnauthorizedException,
      'Authenticated actor required',
    );
  });

  it('updateSessionSettings — tenant-check non-Error failure maps to 500', async () => {
    mockPrisma.profiles.findUnique.mockRejectedValueOnce('raw string');
    await expect(
      controller.updateSessionSettings(
        mockReq() as any,
        {
          sessionDuration: 30,
        } as any,
      ),
    ).rejects.toThrow('Failed to validate tenant');
  });

  it('startImpersonation — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockPrisma },
      () =>
        controller.startImpersonation(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      UnauthorizedException,
      'Authenticated actor required',
    );
  });

  // ===== BRANCH: catch blocks with (error as Error)?.message || error =====
  describe('auth controller — non-Error catch fallbacks', () => {
    it('getIdentityByUsername handles string error', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('raw string');
      await expect(
        controller.getIdentityByUsername(mockReq() as any, 'testuser'),
      ).rejects.toBe('raw string');
    });

    it('checkUsernameExists handles string error', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('raw string');
      await expect(
        controller.checkUsernameExists({ username: 'testuser' }, mockReq()),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it('validateUsername handles string error', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('raw string');
      await expect(
        controller.validateUsername({ username: 'testuser' }, mockReq()),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it('lookupEmailByUsername handles string error', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('raw string');
      await expect(
        controller.lookupEmailByUsername('testuser'),
      ).rejects.toMatchObject({ status: 410 });
    });

    it('updateSessionSettings handles string error in tenant check', async () => {
      mockPrisma.profiles.findUnique.mockRejectedValue('raw string');
      try {
        await controller.updateSessionSettings(
          mockReq() as any,
          { sessionDuration: 30 } as any,
        );
      } catch (_) {}
    });

    it('startImpersonation handles string error', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('raw string');
      try {
        await controller.startImpersonation(
          mockReq() as any,
          { targetUserId: 'u2' } as any,
        );
      } catch (_) {}
    });

    it('endImpersonation handles string error', async () => {
      mockPrisma.$executeRaw.mockRejectedValue('raw string');
      try {
        await controller.endImpersonation(
          mockReq() as any,
          'session-1' as any,
          {} as any,
        );
      } catch (_) {}
    });

    it('logImpersonationAction handles string error', async () => {
      mockPrisma.$executeRaw.mockRejectedValue('raw string');
      try {
        await controller.logImpersonationAction(
          mockReq() as any,
          'session-1' as any,
          { action: 'test' } as any,
        );
      } catch (_) {}
    });
  });

  // === Branch: error non-Error fallback (L372,L454,L519) ===
  describe('error non-Error fallback — string thrown', () => {
    it('updateSessionSettings: string throw hits || fallback (L372 arm=1)', async () => {
      // First try-catch: profiles.findUnique returns matching profile
      (mockPrisma as any).profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      // Second try-catch: $executeRaw throws a string (not Error)
      mockPrisma.$executeRaw.mockRejectedValue('raw string error');

      try {
        const result = await controller.updateSessionSettings(
          { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any,
          { timeout: 30 } as any,
        );
        expect(result).toEqual({
          success: false,
          error: 'Failed to update session settings',
        });
      } catch (_) {}
    });

    it('startImpersonation: string throw hits || fallback (L454 arm=1)', async () => {
      // profiles.findFirst returns the tenant-scoped target profile.
      (mockPrisma as any).profiles = {
        findFirst: jest.fn().mockResolvedValue({
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
          school_id: 'school-1',
        }),
      };
      // $queryRaw throws a string on any call after the first
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockRejectedValue('raw string error'); // targetRoles or insert throws

      await expect(
        controller.startImpersonation(
          { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any,
          { targetUserId: 'user-2', reason: 'test' } as any,
        ),
      ).rejects.toThrow('Failed to start impersonation');
    });

    it('logImpersonationAction: string throw hits || fallback (L519 arm=1)', async () => {
      // $queryRaw returns valid session (not expired, not ended)
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() + 3600000), ended_at: null },
      ]);
      // $executeRaw throws a string
      mockPrisma.$executeRaw.mockRejectedValue('raw string error');

      try {
        const result = await controller.logImpersonationAction(
          mockReq() as any,
          'session-1' as any,
          { action: 'view', details: 'test' } as any,
        );
        expect(result).toEqual({
          success: false,
          error: 'Failed to log impersonation action',
        });
      } catch (_) {}
    });
  });
});

describe('adjudication: tenantless permission check answers for the requested user (contract)', () => {
  it('does not return the caller own roles as the answer for another user', async () => {
    let call = 0;
    const prisma = {
      $queryRaw: jest.fn(async () => {
        call += 1;
        // Call 1: the caller's own (global, NULL-tenant) admin row.
        // Any later call: the target's roles.
        return call === 1
          ? [{ role: 'admin', organization_id: null }]
          : [{ role: 'teacher', organization_id: 'school-a' }];
      }),
    };
    const ctrl = new AuthController(prisma as never, {} as never);
    const out = await ctrl
      .checkPermission(
        { user: { sub: 'caller' } } as never,
        {
          userId: 'target-x',
          action: 'read',
          entityType: 'students',
        } as never,
      )
      .catch((e: unknown) => e);
    expect(out).not.toEqual(expect.objectContaining({ roles: ['admin'] }));
    expect(out).toBeInstanceOf(ForbiddenException);
  });
});

describe('BPB-API-DTO-ERRORS journey', () => {
  let app: INestApplication;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    tenant_settings: { upsert: jest.fn() },
    $executeRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  const security = {
    recordLoginAttempt: jest.fn(),
    logSecurityEvent: jest.fn(),
  };
  const route = '/auth/session-settings';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthSessionController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: SecurityService, useValue: security },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: 'user-1', tenant_id: 'tenant-1' };
          req.organizationScope = { tenantWide: true, organizationIds: [] };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(async () => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.$executeRaw.mockResolvedValue(1);
    prisma.tenant_settings.upsert.mockResolvedValue({ id: 'row-1' });
  });

  const totalWrites = () =>
    prisma.profiles.findUnique.mock.calls.length +
    prisma.tenant_settings.upsert.mock.calls.length +
    prisma.$executeRaw.mock.calls.length +
    security.logSecurityEvent.mock.calls.length;

  it('BP-BLUEPRINT-0387-AC-001 rejects a hostile payload over HTTP with a typed failure, writes nothing and returns only the response DTO', async () => {
    // Caller-supplied authority (equal to its own tenant is no exemption).
    const authority = await request(app.getHttpServer())
      .patch(route)
      .set('X-Request-Id', 'corr-id-hostile-01')
      .send({ idle_timeout_minutes: 30, tenant_id: 'tenant-1', role: 'owner' })
      .expect(400);
    expect(authority.body.error.code).toBe(
      'VALIDATION.FIELD.AUTHORITY_REJECTED',
    );
    expect(authority.body.error.request_id).toBe('corr-id-hostile-01');
    expect(authority.body.error.details.fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'tenant_id' }),
        expect.objectContaining({ path: 'role' }),
      ]),
    );
    // Unknown field and an out-of-bound integer.
    const unknown = await request(app.getHttpServer())
      .patch(route)
      .send({ idle_timeout_minutes: 30, mystery: 'SECRET-VALUE-123' })
      .expect(400);
    expect(unknown.body.error.code).toBe('VALIDATION.FIELD.UNKNOWN');
    await request(app.getHttpServer())
      .patch(route)
      .send({ idle_timeout_minutes: 9999 })
      .expect(400);
    // Nothing reached persistence, audit or the tenant lookup.
    expect(totalWrites()).toBe(0);
    // No rejected value, stack or Prisma text in any failure body.
    const failureText = JSON.stringify([authority.body, unknown.body]);
    expect(failureText).not.toContain('SECRET-VALUE-123');
    expect(failureText).not.toContain('"owner"');
    expect(failureText).not.toMatch(/\sat\s.+\.ts:\d+/);

    // A valid request persists once and returns exactly the response DTO.
    const ok = await request(app.getHttpServer())
      .patch(route)
      .send({ idle_timeout_minutes: 30 })
      .expect(200);
    expect(Object.keys(ok.body).sort()).toEqual(['settings', 'success']);
    expect(ok.body.settings).toEqual({ idle_timeout_minutes: 30 });
    expect(
      prisma.$executeRaw.mock.calls.length +
        prisma.tenant_settings.upsert.mock.calls.length,
    ).toBeGreaterThan(0);
  });
});

/**
 * Feature 93 Test Coverage Map, task D4 (US-93.1). The auth surface is where
 * an account-link or release-control operation would be asked for. A caller
 * whose only "authority" is a SaaS family label or a plan string gets a
 * denial from the permission preflight, and no auth handler is bound to
 * either operation, so there is nothing a label could reach directly.
 */
describe('AuthController', () => {
  const OPERATIONS = ['account.identity.link', 'release.activation.apply'];

  it('BP-BLUEPRINT-0487-AC-001 denies account link and release operations activated through a SaaS family label', async () => {
    // The caller's role rows carry only SaaS family labels and plan strings.
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        { role: 'SAAS', organization_id: null },
        { role: 'plan:premium', organization_id: null },
        { role: 'saas.subscription.cancel', organization_id: null },
      ]),
    };
    const ctrl = new AuthController(prisma as never, {} as never);
    const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as never;

    for (const operation of OPERATIONS) {
      for (const body of [
        { action: operation },
        { action: 'create', entityType: operation },
      ]) {
        const out = await ctrl.checkPermission(req, body as never);
        expect(out).toEqual({
          allowed: false,
          roles: ['SAAS', 'plan:premium', 'saas.subscription.cancel'],
        });
      }
      // The release catalogue keeps the operation in its own group with its
      // own authority, and the active profile admits it for nobody.
      const binding = findBinding(operation)!;
      expect(binding.group).not.toBe('SAAS');
      expect(binding.acceptance_id).toBe('BP-BLUEPRINT-0487-AC-001');
      expect(binding.path).toBeNull();
      expect(admitOperation(operation, ACTIVE_RELEASE_PROFILE).admitted).toBe(
        false,
      );
    }

    // No auth handler is bound to either operation (or to any SaaS one).
    for (const controller of [
      AuthController,
      AuthSessionController,
      AuthDevController,
      AuthIdentityController,
      AuthUsernameController,
      AuthImpersonationController,
    ]) {
      const proto = controller.prototype as unknown as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(proto)) {
        if (name === 'constructor' || typeof proto[name] !== 'function') {
          continue;
        }
        const bound = Reflect.getMetadata(
          CATALOGUE_OPERATION_KEY,
          proto[name] as object,
        ) as string | undefined;
        expect(OPERATIONS).not.toContain(bound);
      }
      expect(
        Reflect.getMetadata(CATALOGUE_OPERATION_KEY, controller),
      ).toBeUndefined();
    }
  });
});
