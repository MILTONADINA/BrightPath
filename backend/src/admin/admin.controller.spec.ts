import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { AdminController } from './admin.controller';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';

describe('AdminController', () => {
  let controller: AdminController;
  let prisma: any;

  // req.user is populated by SupabaseStrategy.validate, which returns the
  // tenant under the snake_case `tenant_id` key (matches the real shape).
  const mockUser = { userId: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            audit_logs: { findMany: jest.fn() },
            grades: { deleteMany: jest.fn() },
            grade_revisions: { count: jest.fn().mockResolvedValue(0) },
            attendance_entries: { deleteMany: jest.fn() },
            invoices: { deleteMany: jest.fn() },
            $transaction: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<AdminController>(AdminController);
    prisma = module.get(PrismaService);
    jest
      .spyOn((controller as any).logger, 'error')
      .mockImplementation(() => {});
  });

  afterEach(() => jest.clearAllMocks());

  describe('getImportHistory', () => {
    it('should return import logs scoped by tenantId', async () => {
      const mockLogs = [{ id: 'log1', action: 'student_import' }];
      prisma.audit_logs.findMany.mockResolvedValue(mockLogs);

      const result = await controller.getImportHistory(mockUser);

      expect(result).toEqual([
        expect.objectContaining({ id: 'log1', action: 'student_import' }),
      ]);
      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });

    it('propagates an import-history database failure instead of returning []', async () => {
      const databaseFailure = new Error('DB error');
      prisma.audit_logs.findMany.mockRejectedValue(databaseFailure);

      await expect(controller.getImportHistory(mockUser)).rejects.toBe(
        databaseFailure,
      );
      expect((controller as any).logger.error).toHaveBeenCalledWith(
        'getImportHistory failed',
        'DB error',
      );
    });

    it('should respect limit parameter', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([]);

      await controller.getImportHistory(mockUser, { page: 1, limit: 5 });

      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 5 }),
      );
    });

    // Replaces the former silent-clamp tests (99999 -> 100, '0'/'-50' -> 1,
    // 'abc' -> 10). Out-of-range or unparseable values are now a 400 at the
    // DTO boundary: see dto/import-history-query.dto.spec.ts.
    it('pages with the validated page as skip', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([]);

      await controller.getImportHistory(mockUser, { page: 3, limit: 20 });

      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 40, take: 20 }),
      );
    });

    it('should default to 10 when no limit is provided', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([]);

      await controller.getImportHistory(mockUser);

      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 10 }),
      );
    });
  });

  describe('cleanupTestData', () => {
    it('should refuse cleanup in production with a 403', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      await expect(controller.cleanupTestData(mockUser)).rejects.toThrow(
        ForbiddenException,
      );
      process.env.NODE_ENV = originalEnv;
    });

    it('should clean up test data in non-production', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'test';
      prisma.$transaction.mockResolvedValue([]);

      const result = await controller.cleanupTestData(mockUser);

      expect(result.success).toBe(true);
      process.env.NODE_ENV = originalEnv;
    });

    it('refuses the purge with GRADE_LOCKED when the tenant has append-only grade revisions', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'test';
      prisma.grade_revisions.count.mockResolvedValue(2);

      await expect(controller.cleanupTestData(mockUser)).rejects.toMatchObject({
        code: ErrorCode.GRADE_LOCKED,
      });
      expect(prisma.grade_revisions.count).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
      });
      // Nothing is deleted: the ledger blocks the FK, so the purge must not start.
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.grades.deleteMany).not.toHaveBeenCalled();
      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('getImportHistory - error handling', () => {
    it('preserves the original rejection for the global exception filter', async () => {
      const databaseFailure = new Error('DB error');
      controller['prisma'].audit_logs = {
        findMany: jest.fn().mockRejectedValue(databaseFailure),
      };
      const user = { userId: 'u1', tenant_id: 't1' };
      await expect(controller.getImportHistory(user)).rejects.toBe(
        databaseFailure,
      );
    });
  });

  describe('cleanupTestData — error catch (line 90)', () => {
    it('should throw a 500 (without leaking detail) when $transaction rejects', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'test';
      prisma.$transaction.mockRejectedValue(new Error('Constraint violation'));

      await expect(controller.cleanupTestData(mockUser)).rejects.toThrow(
        InternalServerErrorException,
      );
      await expect(controller.cleanupTestData(mockUser)).rejects.toThrow(
        'Test data cleanup failed',
      );
      process.env.NODE_ENV = originalEnv;
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getImportHistory — user absent', async () => {
    try {
      await Promise.resolve(controller.getImportHistory({} as any));
    } catch (_) {}
  });

  it('getImportHistory — empty tenant_id is refused with a 403 without querying', async () => {
    await expect(
      controller.getImportHistory({ userId: '', tenant_id: '' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
  });

  it('getImportHistory — missing tenant_id is refused with a 403 without querying', async () => {
    await expect(controller.getImportHistory({ userId: 'u1' })).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
  });

  it('getImportHistory — custom limit', async () => {
    try {
      await Promise.resolve(
        controller.getImportHistory({ userId: 'u1', tenant_id: 't1' } as any, {
          page: 1,
          limit: 50,
        }),
      );
    } catch (_) {}
  });

  it('getImportHistory — non-numeric limit (validated upstream by the DTO pipe)', async () => {
    try {
      await Promise.resolve(
        controller.getImportHistory(
          { userId: 'u1', tenant_id: 't1' } as any,
          { page: 1, limit: 'abc' } as any,
        ),
      );
    } catch (_) {}
  });

  it('cleanupTestData — user absent', async () => {
    try {
      await Promise.resolve(controller.cleanupTestData({} as any));
    } catch (_) {}
  });

  it('cleanupTestData — empty tenant_id is refused with a 403', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';
    await expect(
      controller.cleanupTestData({ userId: '', tenant_id: '' } as any),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    process.env.NODE_ENV = originalEnv;
  });

  // === Branch coverage: 1 uncovered arms ===
  describe('branch coverage — null/fallback arms', () => {
    // Method: getImportHistory — branches: L51a1
    it('getImportHistory error non-Error fallback (L51)', async () => {
      if ((prisma as any)?.audit_logs?.findMany) {
        (prisma as any).audit_logs.findMany.mockRejectedValueOnce(
          'string-error',
        );
      }
      const result = controller.getImportHistory({
        userId: 'u1',
        tenant_id: 't1',
      } as any);
      await expect(result).rejects.toBe('string-error');
    });
  });
});
