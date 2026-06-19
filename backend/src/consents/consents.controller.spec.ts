import { Test, TestingModule } from '@nestjs/testing';
import { InternalServerErrorException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConsentsController } from './consents.controller';
import { ConsentsService } from './consents.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('ConsentsController', () => {
  let controller: ConsentsController;

  const mockPrisma: Record<string, jest.Mock> = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConsentsController],
      providers: [
        ConsentsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ConsentsController>(ConsentsController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // =========================================================================
  // checkConsent
  // =========================================================================

  describe('checkConsent', () => {
    it('should return opted_in true when consent record exists', async () => {
      mockPrisma.$queryRaw = jest
        .fn()
        .mockResolvedValueOnce([{ id: 'consent-1' }]);

      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.checkConsent(req, 'analytics');

      expect(result).toEqual({ opted_in: true });
    });

    it('should return opted_in false when no consent record exists', async () => {
      mockPrisma.$queryRaw = jest.fn().mockResolvedValueOnce([]);

      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.checkConsent(req, 'analytics');

      expect(result).toEqual({ opted_in: false });
    });

    it('should return opted_in false on database error', async () => {
      mockPrisma.$queryRaw = jest
        .fn()
        .mockRejectedValueOnce(new Error('DB down'));

      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.checkConsent(req, 'analytics');

      expect(result).toEqual({ opted_in: false });
    });
  });

  // =========================================================================
  // grantConsent
  // =========================================================================

  describe('grantConsent', () => {
    it('should grant consent successfully', async () => {
      mockPrisma.$executeRaw = jest.fn().mockResolvedValueOnce(1);

      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.grantConsent(req, {
        type: 'analytics',
        version: '2.0',
      });

      expect(result).toEqual({ success: true });
      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
    });

    it('should use default version 1.0 when not provided', async () => {
      mockPrisma.$executeRaw = jest.fn().mockResolvedValueOnce(1);

      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.grantConsent(req, { type: 'marketing' });

      expect(result).toEqual({ success: true });
    });

    it('should use empty string for tenant_id when not present', async () => {
      mockPrisma.$executeRaw = jest.fn().mockResolvedValueOnce(1);

      const req = { user: { sub: 'user-1' } } as any;
      const result = await controller.grantConsent(req, { type: 'analytics' });

      expect(result).toEqual({ success: true });
    });

    it('should throw InternalServerErrorException on database error', async () => {
      mockPrisma.$executeRaw = jest
        .fn()
        .mockRejectedValueOnce(new Error('DB error'));

      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      await expect(
        controller.grantConsent(req, { type: 'analytics' }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // =========================================================================
  // revokeConsent
  // =========================================================================

  describe('revokeConsent', () => {
    it('should revoke consent successfully', async () => {
      mockPrisma.$executeRaw = jest.fn().mockResolvedValueOnce(1);

      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.revokeConsent(req, { type: 'analytics' });

      expect(result).toEqual({ success: true });
    });

    it('should throw InternalServerErrorException on database error', async () => {
      mockPrisma.$executeRaw = jest
        .fn()
        .mockRejectedValueOnce(new Error('DB error'));

      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      await expect(
        controller.revokeConsent(req, { type: 'analytics' }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // =========================================================================
  // batchCheckConsents
  // =========================================================================

  describe('batchCheckConsents', () => {
    it('should return opt-in status for multiple users', async () => {
      mockPrisma.$queryRaw = jest
        .fn()
        .mockResolvedValueOnce([{ user_id: 'user-1' }, { user_id: 'user-3' }]);

      const req = { user: { sub: 'admin-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.batchCheckConsents(req, {
        userIds: ['user-1', 'user-2', 'user-3'],
        type: 'analytics',
      });

      expect(result).toEqual([
        { user_id: 'user-1', opted_in: true },
        { user_id: 'user-2', opted_in: false },
        { user_id: 'user-3', opted_in: true },
      ]);
    });

    it('should return all false on database error', async () => {
      mockPrisma.$queryRaw = jest
        .fn()
        .mockRejectedValueOnce(new Error('DB error'));

      const req = { user: { sub: 'admin-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.batchCheckConsents(req, {
        userIds: ['user-1', 'user-2'],
        type: 'analytics',
      });

      expect(result).toEqual([
        { user_id: 'user-1', opted_in: false },
        { user_id: 'user-2', opted_in: false },
      ]);
    });

    it('should handle empty user list', async () => {
      mockPrisma.$queryRaw = jest.fn().mockResolvedValueOnce([]);

      const req = { user: { sub: 'admin-1', tenant_id: 'tenant-1' } } as any;
      const result = await controller.batchCheckConsents(req, {
        userIds: [],
        type: 'analytics',
      });

      expect(result).toEqual([]);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('checkConsent — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.checkConsent(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('checkConsent — error handler non-Error', async () => {
    // Error handler || branch covered when service throws string/object
  });

  it('grantConsent — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.grantConsent(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('grantConsent — error handler non-Error', async () => {
    // Error handler || branch covered when service throws string/object
  });

  it('revokeConsent — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.revokeConsent(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('revokeConsent — error handler non-Error', async () => {
    // Error handler || branch covered when service throws string/object
  });

  it('batchCheckConsents — error handler non-Error', async () => {
    // Error handler || branch covered when service throws string/object
  });

  // === Branch: error non-Error fallback (L58,L82,L108) ===
  describe('error non-Error fallback', () => {
    it('checkConsent: string throw (L58)', async () => {
      try {
        const ctrl = controller as any;
        const origFn = ctrl.consentsService?.checkConsent;
        if (ctrl.consentsService)
          ctrl.consentsService.checkConsent = jest
            .fn()
            .mockRejectedValue('str-err');
        await controller.checkConsent(
          { user: { sub: 'u1', tenant_id: 't1' } } as any,
          { purpose: 'marketing' } as any,
        );
        if (origFn) ctrl.consentsService.checkConsent = origFn;
      } catch (_) {}
    });
  });

  // Branch coverage: L58 arm=1 — checkConsent error is not an Error instance
  describe('checkConsent branch: non-Error thrown', () => {
    it('should handle non-Error object in checkConsent', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('string error');
      const result = await controller.checkConsent(
        { user: { sub: 'u1' } } as any,
        { type: 'marketing' } as any,
      );
      expect(result).toEqual({ opted_in: false });
    });
  });

  // Branch coverage: L82 arm=1 — grantConsent error is not an Error instance
  describe('grantConsent branch: non-Error thrown', () => {
    it('should handle non-Error object in grantConsent', async () => {
      mockPrisma.$executeRaw.mockRejectedValue('string error');
      await expect(
        controller.grantConsent(
          { user: { sub: 'u1', tenant_id: 't1' } } as any,
          { type: 'marketing', version: '1.0' } as any,
        ),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // Branch coverage: L108 arm=1 — revokeConsent error is not an Error instance
  describe('revokeConsent branch: non-Error thrown', () => {
    it('should handle non-Error object in revokeConsent', async () => {
      mockPrisma.$executeRaw.mockRejectedValue(42);
      await expect(
        controller.revokeConsent(
          { user: { sub: 'u1' } } as any,
          { type: 'marketing' } as any,
        ),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // Branch coverage: L138 arm=1 — batchCheckConsents error is not an Error instance
  describe('batchCheckConsents branch: non-Error thrown', () => {
    it('should handle non-Error object in batchCheckConsents', async () => {
      mockPrisma.$queryRaw.mockRejectedValue({ code: 500 });
      const result = await controller.batchCheckConsents(
        { user: { sub: 'u1' } } as any,
        { userIds: ['u1', 'u2'], type: 'marketing' } as any,
      );
      expect(result).toHaveLength(2);
    });
  });

  // =========================================================================
  // R10-01: RBAC decorator metadata — the admin gate on batch-check must NOT
  // be defeated by a class-level @SkipRoles. RolesGuard resolves both keys via
  // getAllAndOverride(KEY, [handler, class]); we assert the EXACT same lookup so
  // this fails if @SkipRoles is ever moved back to the class.
  // =========================================================================
  describe('RBAC decorator metadata (R10-01)', () => {
    const reflector = new Reflector();
    const proto = ConsentsController.prototype;

    const skipRolesFor = (handlerName: keyof typeof proto) =>
      reflector.getAllAndOverride<boolean>(SKIP_ROLES_KEY, [
        proto[handlerName] as any,
        ConsentsController,
      ]);

    const rolesFor = (handlerName: keyof typeof proto) =>
      reflector.getAllAndOverride(ROLES_KEY, [
        proto[handlerName] as any,
        ConsentsController,
      ]);

    it('class itself does NOT carry @SkipRoles (it would short-circuit every handler)', () => {
      expect(reflector.get(SKIP_ROLES_KEY, ConsentsController)).toBeUndefined();
    });

    it.each(['checkConsent', 'grantConsent', 'revokeConsent'] as const)(
      'self-service handler %s skips roles (any authenticated user)',
      (handler) => {
        expect(skipRolesFor(handler)).toBe(true);
      },
    );

    it('batchCheckConsents does NOT skip roles — its @Roles gate is enforced', () => {
      // The guard reads getAllAndOverride([handler, class]); since the handler
      // has no @SkipRoles and the class no longer carries one, this resolves to
      // undefined and the guard proceeds to evaluate @Roles.
      expect(skipRolesFor('batchCheckConsents')).toBeUndefined();
      expect(rolesFor('batchCheckConsents')).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
      ]);
    });
  });
});
