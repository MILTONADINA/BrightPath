import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { ImpersonationService } from './impersonation.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ImpersonationService', () => {
  let service: ImpersonationService;
  let mockPrisma: Record<string, jest.Mock> & {
    profiles: { findUnique: jest.Mock };
  };

  const createMockPrisma = () =>
    ({
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
      profiles: {
        findUnique: jest.fn(),
      },
    }) as any;

  beforeEach(async () => {
    mockPrisma = createMockPrisma();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImpersonationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get(ImpersonationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ============ startImpersonation ============

  describe('startImpersonation', () => {
    it('should throw ForbiddenException when target is from different tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'other-tenant',
      });

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when target profile not found', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should block role escalation (target has equal authority)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockResolvedValueOnce([{ role: 'admin' }]);

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should block role escalation (target has higher authority)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockResolvedValueOnce([{ role: 'platform_admin' }]);

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should succeed when impersonating lower-authority user', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockResolvedValueOnce([{ role: 'teacher' }])
        .mockResolvedValueOnce([{ id: 'session-123' }]);

      const result = await service.startImpersonation('user-1', 'tenant-1', {
        targetUserId: 'target-1',
        reason: 'debugging',
      });

      expect((result as any).session).toBeDefined();
      expect((result as any).session.id).toBe('session-123');
      expect((result as any).token).toBe('impersonation_session-123');
      expect((result as any).session.expires_at).toBeInstanceOf(Date);
    });

    it('should use empty string when tenant_id is missing (matching empty profile)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: '' });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockResolvedValueOnce([{ role: 'teacher' }])
        .mockResolvedValueOnce([{ id: 'session-1' }]);

      const result = await service.startImpersonation('user-1', '', {
        targetUserId: 'target-1',
        reason: 'test',
      });
      expect((result as any).session).toBeDefined();
    });

    it('should return error on unexpected failure', async () => {
      mockPrisma.profiles.findUnique.mockRejectedValue(new Error('DB error'));

      const result = await service.startImpersonation('user-1', 'tenant-1', {
        targetUserId: 'target-1',
        reason: 'debugging',
      });

      expect((result as any).error).toContain('Failed to start impersonation');
    });

    it('should fall back to raw value when a non-Error is thrown', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockRejectedValue('raw string error');

      const result = await service.startImpersonation('user-1', 'tenant-1', {
        targetUserId: 'target-1',
        reason: 'test',
      });
      expect((result as any).error).toBe('Failed to start impersonation');
    });
  });

  // ============ endImpersonation ============

  describe('endImpersonation', () => {
    it('should return not found when session does not belong to admin/tenant', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const result = await service.endImpersonation(
        'session-1',
        'admin-1',
        'tenant-1',
      );

      expect(result.success).toBe(false);
      expect((result as any).error).toContain('not found');
      // ownership-scoped SELECT must run; no UPDATE attempted
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('should return error when session already expired', async () => {
      const pastDate = new Date(Date.now() - 1000);
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: pastDate, ended_at: null },
      ]);

      const result = await service.endImpersonation(
        'session-1',
        'admin-1',
        'tenant-1',
      );

      expect(result.success).toBe(false);
      expect((result as any).error).toContain('expired');
    });

    it('should return error when session already ended', async () => {
      const futureDate = new Date(Date.now() + 60000);
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: futureDate, ended_at: new Date() },
      ]);

      const result = await service.endImpersonation(
        'session-1',
        'admin-1',
        'tenant-1',
      );

      expect(result.success).toBe(false);
      expect((result as any).error).toContain('already ended');
    });

    it('should proceed when expires_at is null (no expiration set)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: null, ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await service.endImpersonation(
        'session-1',
        'admin-1',
        'tenant-1',
      );
      expect(result.success).toBe(true);
    });

    it('should end session successfully', async () => {
      const futureDate = new Date(Date.now() + 60000);
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: futureDate, ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await service.endImpersonation(
        'session-1',
        'admin-1',
        'tenant-1',
      );

      expect(result.success).toBe(true);
    });

    it('should return failure on DB error', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('DB error'));

      const result = await service.endImpersonation(
        'session-1',
        'admin-1',
        'tenant-1',
      );

      expect(result.success).toBe(false);
    });

    it('should fall back to raw value when a non-Error is thrown', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('raw string error');

      const result = await service.endImpersonation(
        'session-1',
        'admin-1',
        'tenant-1',
      );
      expect(result.success).toBe(false);
    });
  });

  // ============ logImpersonationAction ============

  describe('logImpersonationAction', () => {
    it('should throw ForbiddenException when session not found / not owned', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await expect(
        service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
          action: 'view.profile',
        }),
      ).rejects.toThrow(ForbiddenException);
      // ownership-scoped SELECT must run; no audit INSERT attempted
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when session already ended', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() + 60000), ended_at: new Date() },
      ]);

      await expect(
        service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
          action: 'view.profile',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when session expired', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() - 1000), ended_at: null },
      ]);

      await expect(
        service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
          action: 'view.profile',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should log action successfully for active session', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() + 60000), ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await service.logImpersonationAction(
        'session-1',
        'admin-1',
        'tenant-1',
        {
          action: 'view.profile',
          details: 'Viewed student profile',
        },
      );

      expect(result.success).toBe(true);
    });

    it('should proceed when expires_at is null (session never expires)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: null, ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await service.logImpersonationAction(
        'session-1',
        'admin-1',
        'tenant-1',
        {
          action: 'view.profile',
          details: 'test',
        },
      );
      expect(result.success).toBe(true);
    });

    it('should return failure on DB error during logging', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() + 60000), ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockRejectedValue(new Error('DB error'));

      const result = await service.logImpersonationAction(
        'session-1',
        'admin-1',
        'tenant-1',
        {
          action: 'view.profile',
        },
      );

      expect(result.success).toBe(false);
      expect((result as any).error).toContain('Failed to log');
    });

    it('should fall back to raw value when a non-Error is thrown', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() + 3600000), ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockRejectedValue('raw string error');

      const result = await service.logImpersonationAction(
        'session-1',
        'admin-1',
        'tenant-1',
        {
          action: 'view',
          details: 'test',
        },
      );
      expect(result).toEqual({
        success: false,
        error: 'Failed to log impersonation action',
      });
    });
  });
});
