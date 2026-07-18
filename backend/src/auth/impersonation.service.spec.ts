import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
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

    // SECURITY (R43): the caller's + target's authority level must be computed
    // ONLY from role rows in the acting tenant (or platform-global, tenant_id
    // NULL) — never from roles held in some OTHER tenant. An unscoped query let a
    // caller who is a low-privilege member here but an admin elsewhere escalate.
    it('scopes both authority-level role queries to the acting tenant (or platform-global)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockResolvedValueOnce([{ role: 'teacher' }])
        .mockResolvedValueOnce([{ id: 'session-xyz' }]);

      await service.startImpersonation('user-1', 'tenant-1', {
        targetUserId: 'target-1',
        reason: 'debugging',
      });

      const sqlOf = (call: unknown[]) => (call[0] as string[]).join('?');
      const roleCalls = mockPrisma.$queryRaw.mock.calls.filter((c) =>
        sqlOf(c).includes('FROM user_roles'),
      );
      // exactly the impersonator query + the target query, both tenant-scoped.
      expect(roleCalls).toHaveLength(2);
      for (const c of roleCalls) {
        const sql = sqlOf(c);
        expect(sql).toContain('tenant_id');
        expect(sql).toContain('IS NULL'); // platform-global roles still count
        expect(c).toContain('tenant-1'); // acting tenant bound as a param
      }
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

    it('should throw 500 on unexpected failure', async () => {
      mockPrisma.profiles.findUnique.mockRejectedValue(new Error('DB error'));

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should throw 500 when a non-Error is thrown (raw value path)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockRejectedValue('raw string error');

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'test',
        }),
      ).rejects.toThrow('Failed to start impersonation');
    });
  });

  // ============ endImpersonation ============

  describe('endImpersonation', () => {
    it('should throw 404 when session does not belong to admin/tenant (F-035)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await expect(
        service.endImpersonation('session-1', 'admin-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
      // ownership-scoped SELECT must run; no UPDATE attempted
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('should throw 400 when session already expired (F-035)', async () => {
      const pastDate = new Date(Date.now() - 1000);
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: pastDate, ended_at: null },
      ]);

      await expect(
        service.endImpersonation('session-1', 'admin-1', 'tenant-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw 400 when session already ended (F-035)', async () => {
      const futureDate = new Date(Date.now() + 60000);
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: futureDate, ended_at: new Date() },
      ]);

      await expect(
        service.endImpersonation('session-1', 'admin-1', 'tenant-1'),
      ).rejects.toThrow(BadRequestException);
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

    it('should throw 500 on DB error (F-035)', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('DB error'));

      await expect(
        service.endImpersonation('session-1', 'admin-1', 'tenant-1'),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should throw 500 when a non-Error is thrown (F-035)', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('raw string error');

      await expect(
        service.endImpersonation('session-1', 'admin-1', 'tenant-1'),
      ).rejects.toThrow(InternalServerErrorException);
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
      // Root-cause guard: INSERT must target real audit_logs columns
      // (resource_type/status NOT NULL, changes JSONB — never a `details` column)
      // and record the ADMIN as user_id, with the session in resource_id.
      const [strings, ...values] = mockPrisma.$executeRaw.mock.calls[0];
      const sql = (strings as string[]).join('?');
      expect(sql).toContain('INSERT INTO audit_logs');
      expect(sql).toContain('resource_type');
      expect(sql).toContain('resource_id');
      expect(sql).toContain('changes');
      expect(sql).toContain('status');
      expect(sql).not.toContain('details');
      // First interpolated value is user_id -> must be the admin, not the session.
      expect(values[0]).toBe('admin-1');
      expect(values).toContain('session-1');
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

    it('should throw 500 on DB error during logging (F-035)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() + 60000), ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockRejectedValue(new Error('DB error'));

      await expect(
        service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
          action: 'view.profile',
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should throw 500 when a non-Error is thrown (F-035)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() + 3600000), ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockRejectedValue('raw string error');

      await expect(
        service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
          action: 'view',
          details: 'test',
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });
});
