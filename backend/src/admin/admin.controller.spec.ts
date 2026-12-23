import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { PrismaService } from '../prisma/prisma.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ImportHistoryQueryDto } from './dto/import-history-query.dto';
import { expectRefusal, fixture } from '../auth/refusal-proof.spec-helper';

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

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getImportHistory — user absent', async () => {
    await expectRefusal(
      { prisma, mockUser },
      () => controller.getImportHistory(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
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
    prisma.audit_logs.findMany.mockResolvedValue([]);
    await expect(
      controller.getImportHistory(
        { userId: 'u1', tenant_id: 't1' },
        { page: 3, limit: 50 },
      ),
    ).resolves.toEqual([]);
    // Page 3 of 50: the tenant-bound read skips 100 rows and takes 50.
    expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't1' }),
        skip: 100,
        take: 50,
      }),
    );
  });

  it('getImportHistory — non-numeric limit (validated upstream by the DTO pipe)', async () => {
    // The controller trusts the DTO; the DTO is what refuses 'abc' (and an
    // out-of-range 101) before the handler can run.
    const errorsFor = async (limit: unknown) =>
      (
        await validate(
          plainToInstance(ImportHistoryQueryDto, { page: 1, limit }),
        )
      ).map((e) => e.property);
    await expect(errorsFor('abc')).resolves.toEqual(['limit']);
    await expect(errorsFor('101')).resolves.toEqual(['limit']);
    await expect(errorsFor('50')).resolves.toEqual([]);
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
