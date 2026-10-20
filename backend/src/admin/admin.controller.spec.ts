import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { ImportHistoryQueryDto } from './dto/import-history-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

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

  const tenantWide = { tenantWide: true, organizationIds: [] };
  const schoolOnly = { tenantWide: false, organizationIds: ['school-a'] };
  const reqWith = (organizationScope: unknown) =>
    ({ organizationScope }) as any;
  const validate = (value: Record<string, unknown>) =>
    new ValidationPipe({ transform: true, whitelist: true }).transform(value, {
      type: 'query',
      metatype: ImportHistoryQueryDto,
    });

  describe('getImportHistory', () => {
    it('should return import logs scoped by tenantId', async () => {
      const mockLogs = [{ id: 'log1', action: 'import_students' }];
      prisma.audit_logs.findMany.mockResolvedValue(mockLogs);

      const result = await controller.getImportHistory(mockUser, {});

      expect(result).toEqual(mockLogs);
      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            resource_type: 'import',
            action: { startsWith: 'import_' },
          },
        }),
      );
    });

    it('propagates an import-history database failure instead of returning []', async () => {
      const databaseFailure = new Error('DB error');
      prisma.audit_logs.findMany.mockRejectedValue(databaseFailure);

      await expect(controller.getImportHistory(mockUser, {})).rejects.toBe(
        databaseFailure,
      );
      expect((controller as any).logger.error).toHaveBeenCalledWith(
        'getImportHistory failed',
        'DB error',
      );
    });

    it('takes the requested limit and skips earlier pages', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([]);

      await controller.getImportHistory(mockUser, { limit: 5, page: 3 });

      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 5, skip: 10 }),
      );
    });

    it('defaults to the first page of 25 when no paging is provided', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([]);

      await controller.getImportHistory(mockUser, {});

      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 25, skip: 0 }),
      );
    });

    it.each([
      ['non-numeric limit', { limit: 'abc' }],
      ['limit above 100', { limit: '101' }],
      ['limit of zero', { limit: '0' }],
      ['page of zero', { page: '0' }],
    ])('rejects a %s with 400 instead of silently coercing', async (_n, q) => {
      await expect(validate(q)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('binds the validated DTO as the query metatype', () => {
      const types = Reflect.getMetadata(
        'design:paramtypes',
        AdminController.prototype,
        'getImportHistory',
      );
      expect(types[1]).toBe(ImportHistoryQueryDto);
    });

    it('accepts limit=100 and a later page', async () => {
      await expect(
        validate({ limit: '100', page: '2' }),
      ).resolves.toMatchObject({ limit: 100, page: 2 });
    });
  });

  describe('cleanupTestData', () => {
    const withEnv = async (env: string, fn: () => Promise<void>) => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = env;
      try {
        await fn();
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    };

    it('should refuse cleanup in production with a 403', async () => {
      await withEnv('production', async () => {
        await expect(
          controller.cleanupTestData(mockUser, reqWith(tenantWide)),
        ).rejects.toThrow(ForbiddenException);
        expect(prisma.$transaction).not.toHaveBeenCalled();
      });
    });

    it('deletes only the caller tenant rows in non-production', async () => {
      await withEnv('test', async () => {
        prisma.$transaction.mockResolvedValue([]);

        const result = await controller.cleanupTestData(
          mockUser,
          reqWith(tenantWide),
        );

        expect(result.success).toBe(true);
        const scoped = { where: { tenant_id: 'tenant-1' } };
        expect(prisma.grades.deleteMany).toHaveBeenCalledWith(scoped);
        expect(prisma.attendance_entries.deleteMany).toHaveBeenCalledWith(
          scoped,
        );
        expect(prisma.invoices.deleteMany).toHaveBeenCalledWith(scoped);
        expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      });
    });

    it('refuses a school-scoped admin: the purge is tenant-wide', async () => {
      await withEnv('test', async () => {
        await expect(
          controller.cleanupTestData(mockUser, reqWith(schoolOnly)),
        ).rejects.toThrow(ForbiddenException);
        await expect(
          controller.cleanupTestData(mockUser, reqWith(undefined)),
        ).rejects.toThrow(ForbiddenException);
        expect(prisma.grades.deleteMany).not.toHaveBeenCalled();
        expect(prisma.$transaction).not.toHaveBeenCalled();
      });
    });

    it('pins the admin roles on both routes (INV-SEC-003)', () => {
      const roles = (fn: unknown) =>
        [...Reflect.getMetadata(ROLES_KEY, fn as object)].sort();
      expect(roles(AdminController.prototype.cleanupTestData)).toEqual(
        [UserRole.ADMIN, UserRole.PLATFORM_ADMIN].sort(),
      );
      expect(roles(AdminController.prototype.getImportHistory)).toEqual(
        [UserRole.ADMIN, UserRole.PLATFORM_ADMIN, UserRole.SCHOOL_ADMIN].sort(),
      );
      expect(Reflect.getMetadata('__guards__', AdminController)).toEqual([
        SupabaseGuard,
        RolesGuard,
      ]);
    });
  });

  describe('getImportHistory - error handling', () => {
    it('preserves the original rejection for the global exception filter', async () => {
      const databaseFailure = new Error('DB error');
      controller['prisma'].audit_logs = {
        findMany: jest.fn().mockRejectedValue(databaseFailure),
      };
      const user = { userId: 'u1', tenant_id: 't1' };
      await expect(controller.getImportHistory(user, {})).rejects.toBe(
        databaseFailure,
      );
    });
  });

  describe('cleanupTestData — error catch (line 90)', () => {
    it('should throw a 500 (without leaking detail) when $transaction rejects', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'test';
      prisma.$transaction.mockRejectedValue(new Error('Constraint violation'));

      await expect(
        controller.cleanupTestData(mockUser, reqWith(tenantWide)),
      ).rejects.toThrow(InternalServerErrorException);
      await expect(
        controller.cleanupTestData(mockUser, reqWith(tenantWide)),
      ).rejects.toThrow('Test data cleanup failed');
      process.env.NODE_ENV = originalEnv;
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getImportHistory — user without tenant returns [] without querying', async () => {
    const result = await controller.getImportHistory({} as any, {});
    expect(result).toEqual([]);
    expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
  });

  it('getImportHistory — empty tenant_id returns [] without querying', async () => {
    const result = await controller.getImportHistory(
      { userId: '', tenant_id: '' } as any,
      {},
    );
    expect(result).toEqual([]);
    expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
  });

  it('cleanupTestData — absent user is refused with a 403 and deletes nothing', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';
    try {
      await expect(
        controller.cleanupTestData({} as any, reqWith(tenantWide)),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.grades.deleteMany).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  it('cleanupTestData — empty tenant_id is refused with a 403', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';
    try {
      await expect(
        controller.cleanupTestData(
          { userId: '', tenant_id: '' } as any,
          reqWith(tenantWide),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  describe('branch coverage — null/fallback arms', () => {
    it('getImportHistory error non-Error fallback', async () => {
      prisma.audit_logs.findMany.mockRejectedValueOnce('string-error');
      await expect(
        controller.getImportHistory({ userId: 'u1', tenant_id: 't1' }, {}),
      ).rejects.toBe('string-error');
    });
  });
});
