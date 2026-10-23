import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { createGlobalValidationPipe } from '../app-setup';
import { AdminController } from './admin.controller';
import { DataImportLogController } from './data-import-log.controller';
import { ImportHistoryQueryDto } from './dto/import-history-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

type Row = {
  id: string;
  created_at: Date;
  tenant_id: string;
  resource_type: string;
  action: string;
  resource_id?: string;
};

/**
 * In-memory audit_logs honouring the Prisma arguments the reader sends
 * (where / orderBy / cursor / skip / take), so paging is proven end to end.
 */
function fakeAuditLogs(rows: Row[]) {
  const matching = (where: Record<string, any>) =>
    rows.filter(
      (r) =>
        r.tenant_id === where.tenant_id &&
        r.resource_type === where.resource_type &&
        r.action.startsWith(where.action.startsWith) &&
        (where.id === undefined || r.id === where.id),
    );
  return {
    findFirst: jest.fn(async (args: Record<string, any>) => {
      const hit = matching(args.where)[0];
      return hit ? { id: hit.id } : null;
    }),
    findMany: jest.fn(async (args: Record<string, any>) => {
      const sorted = matching(args.where).sort(
        (a, b) =>
          b.created_at.getTime() - a.created_at.getTime() ||
          (a.id < b.id ? 1 : -1),
      );
      const start = args.cursor
        ? sorted.findIndex((r) => r.id === args.cursor.id) + (args.skip ?? 0)
        : 0;
      return sorted.slice(start, start + args.take);
    }),
    count: jest.fn(
      async (args: Record<string, any>) => matching(args.where).length,
    ),
  };
}

const rowId = (i: number) => `00000000-0000-4000-8000-00000000000${i}`;
const FOREIGN_ID = '99999999-9999-4999-8999-999999999999';
const cursorFor = (id: string) =>
  Buffer.from(JSON.stringify({ version: 3, id, position: 'at' })).toString(
    'base64url',
  );

describe('AdminController', () => {
  let controller: AdminController;
  let prisma: any;
  let loggerError: jest.SpyInstance;

  // req.user is populated by SupabaseStrategy.validate, which returns the
  // tenant under the snake_case `tenant_id` key (matches the real shape).
  const mockUser = { userId: 'user-1', tenant_id: 'tenant-1' };
  const tenantWide = { tenantWide: true, organizationIds: [] };
  const schoolOnly = { tenantWide: false, organizationIds: ['school-a'] };
  const reqWith = (organizationScope: unknown) =>
    ({ organizationScope }) as any;
  // The production pipe (app-setup.ts), not a look-alike.
  const pipe = () => createGlobalValidationPipe(new Logger('spec'));
  const validate = (value: Record<string, unknown>) =>
    pipe().transform(value, { type: 'query', metatype: ImportHistoryQueryDto });
  const query = (q: Partial<ImportHistoryQueryDto> = {}) =>
    Object.assign(new ImportHistoryQueryDto(), q);

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            audit_logs: {
              findMany: jest.fn(),
              findFirst: jest.fn(),
              count: jest.fn(),
            },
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
    loggerError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});
  });

  afterEach(() => jest.clearAllMocks());

  describe('getImportHistory', () => {
    it('reads a keyset page: tenant + producer discriminant, id tie-break, limit+1', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([
        { id: 'log1', created_at: new Date() },
      ]);
      prisma.audit_logs.count.mockResolvedValue(1);

      const result = await controller.getImportHistory(
        mockUser,
        reqWith(tenantWide),
        query(),
      );

      expect(result).toMatchObject({
        success: true,
        data: [{ id: 'log1' }],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: null },
      });
      const where = {
        tenant_id: 'tenant-1',
        resource_type: 'import',
        action: { startsWith: 'import_' },
      };
      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 26,
      });
      expect(prisma.audit_logs.count).toHaveBeenCalledWith({ where });
    });

    it('traverses three pages of tied timestamps with no duplicate or dropped row', async () => {
      const sameInstant = new Date('2026-10-19T10:00:00.000Z');
      const rows: Row[] = Array.from({ length: 5 }, (_, i) => ({
        id: rowId(i),
        created_at: sameInstant,
        tenant_id: 'tenant-1',
        resource_type: 'import',
        action: 'import_students',
      }));
      rows.push({ ...rows[0], id: FOREIGN_ID, tenant_id: 'tenant-2' });
      prisma.audit_logs = fakeAuditLogs(rows);

      const seen: string[] = [];
      let after: string | undefined;
      let pages = 0;
      do {
        const page: any = await controller.getImportHistory(
          mockUser,
          reqWith(tenantWide),
          query({ limit: 2, after }),
        );
        seen.push(...page.data.map((r: Row) => r.id));
        after = page.meta.nextCursor ?? undefined;
        pages += 1;
        expect(page.meta.hasMore).toBe(after !== undefined);
      } while (after && pages < 10);

      expect(pages).toBe(3);
      expect(seen).toEqual([4, 3, 2, 1, 0].map(rowId));
    });

    it('turns a malformed cursor into a 400 without querying rows', async () => {
      await expect(
        controller.getImportHistory(
          mockUser,
          reqWith(tenantWide),
          query({ after: 'not-a-cursor' }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it.each([
      ['a non-UUID id', cursorFor('not-a-uuid')],
      ['an injection-shaped id', cursorFor("1' OR '1'='1")],
    ])(
      'rejects a well-formed cursor carrying %s with 400 before any query',
      async (_n, after) => {
        await expect(
          controller.getImportHistory(
            mockUser,
            reqWith(tenantWide),
            query({ after }),
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(prisma.audit_logs.findFirst).not.toHaveBeenCalled();
        expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
      },
    );

    it('rejects a cursor naming another tenant row with 400 instead of shifting the page', async () => {
      prisma.audit_logs = fakeAuditLogs([
        {
          id: FOREIGN_ID,
          created_at: new Date(),
          tenant_id: 'tenant-2',
          resource_type: 'import',
          action: 'import_staff',
        },
      ]);
      await expect(
        controller.getImportHistory(
          mockUser,
          reqWith(tenantWide),
          query({ after: cursorFor(FOREIGN_ID) }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.audit_logs.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          resource_type: 'import',
          action: { startsWith: 'import_' },
          id: FOREIGN_ID,
        },
        select: { id: true },
      });
      expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it('propagates an import-history database failure instead of returning []', async () => {
      const databaseFailure = new Error('DB error');
      prisma.audit_logs.findMany.mockRejectedValue(databaseFailure);
      prisma.audit_logs.count.mockResolvedValue(0);

      await expect(
        controller.getImportHistory(mockUser, reqWith(tenantWide), query()),
      ).rejects.toBe(databaseFailure);
      expect(loggerError).toHaveBeenCalledWith(
        'getImportHistory failed',
        'DB error',
      );
    });

    it('logs and rethrows a non-Error rejection untouched', async () => {
      prisma.audit_logs.findMany.mockRejectedValueOnce('string-error');
      prisma.audit_logs.count.mockResolvedValue(0);
      await expect(
        controller.getImportHistory(mockUser, reqWith(tenantWide), query()),
      ).rejects.toBe('string-error');
    });

    it.each([
      ['a school-scoped admin', reqWith(schoolOnly)],
      ['a caller with no resolved scope', reqWith(undefined)],
    ])(
      'refuses %s with 403: audit_logs has no school column',
      async (_n, req) => {
        await expect(
          controller.getImportHistory(mockUser, req, query()),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['an absent tenant', {}],
      ['an empty tenant', { userId: '', tenant_id: '' }],
    ])('refuses %s with 403 instead of returning []', async (_n, user) => {
      await expect(
        controller.getImportHistory(user, reqWith(tenantWide), query()),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it.each([
      ['non-numeric limit', { limit: 'abc' }],
      ['limit above 100', { limit: '101' }],
      ['limit of zero', { limit: '0' }],
      ['trailing garbage after the limit', { limit: '5abc' }],
      ['a fractional limit', { limit: '1.9' }],
      ['an empty limit', { limit: '' }],
      ['page (offset paging is not offered)', { page: '1' }],
      ['before (backward paging is not offered)', { before: 'x' }],
      ['sort (the order is fixed)', { sort: 'created_at:asc' }],
      ['an oversized cursor', { after: 'a'.repeat(2049) }],
    ])('rejects %s with 400 (forbidNonWhitelisted)', async (_n, q) => {
      await expect(validate(q)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('accepts limit=100 and a cursor', async () => {
      await expect(
        validate({ limit: '100', after: 'abc' }),
      ).resolves.toMatchObject({
        limit: 100,
        after: 'abc',
      });
    });

    it('binds the validated DTO to the @Query() argument', () => {
      const args = Reflect.getMetadata(
        ROUTE_ARGS_METADATA,
        AdminController,
        'getImportHistory',
      );
      const queryArg = Object.entries(args).find(([key]) =>
        key.startsWith(`${RouteParamtypes.QUERY}:`),
      );
      expect(queryArg).toBeDefined();
      const index = (queryArg![1] as { index: number }).index;
      const types = Reflect.getMetadata(
        'design:paramtypes',
        AdminController.prototype,
        'getImportHistory',
      );
      expect(types[index]).toBe(ImportHistoryQueryDto);
    });
  });

  // INV-CONTRACT-035: producer and reader are exercised against ONE store.
  describe('producer/reader pair (INV-CONTRACT-035)', () => {
    it('lists the row POST /data/import/log persisted, and no client-reported row', async () => {
      const store: Row[] = [
        {
          id: 'telemetry',
          created_at: new Date('2026-10-19T09:00:00.000Z'),
          tenant_id: 'tenant-1',
          resource_type: 'import',
          action: 'client.reported',
        },
      ];
      const jobId = '11111111-1111-4111-8111-111111111111';
      const writer = new DataImportLogController({
        job_queue: {
          findFirst: jest.fn().mockResolvedValue({
            id: jobId,
            payload: {
              entityType: 'staff',
              result: { success: 1, failed: 0, errors: [] },
            },
          }),
        },
        audit_logs: {
          create: jest.fn(async ({ data }: { data: Row }) => {
            const row = { ...data, id: 'written', created_at: new Date() };
            store.push(row);
            return row;
          }),
        },
      } as any);
      await writer.logImport({ job_id: jobId }, {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        organizationScope: tenantWide,
        headers: {},
      } as any);
      prisma.audit_logs = fakeAuditLogs(store);

      const page: any = await controller.getImportHistory(
        mockUser,
        reqWith(tenantWide),
        query(),
      );
      expect(page.data.map((r: Row) => r.id)).toEqual(['written']);
      expect(page.data[0].action).toBe('import_staff');
    });
  });

  describe('dev regression cases adapted to the keyset contract', () => {
    const history = async (
      user = mockUser,
      value: Record<string, unknown> = {},
    ) =>
      controller.getImportHistory(
        user,
        reqWith(tenantWide),
        await validate(value),
      );

    beforeEach(() => {
      prisma.audit_logs.findMany.mockResolvedValue([]);
      prisma.audit_logs.count.mockResolvedValue(0);
    });

    it('should return import logs scoped by tenantId', async () => {
      const mockLogs = [
        { id: 'log1', action: 'import_students', created_at: new Date() },
      ];
      prisma.audit_logs.findMany.mockResolvedValue(mockLogs);
      const result = await history();
      expect(result.data).toEqual(mockLogs);
      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });

    it('should respect limit parameter with a keyset lookahead', async () => {
      await history(mockUser, { limit: '5' });
      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 6 }),
      );
    });

    it('should reject an excessive limit of 101 with 400 and accept 100', async () => {
      await expect(history(mockUser, { limit: '101' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
      const result = await history(mockUser, { limit: '100' });
      expect(result.meta.limit).toBe(100);
      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 101 }),
      );
    });

    it('should reject a non-positive limit with 400', async () => {
      await expect(history(mockUser, { limit: '0' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it('should reject a negative limit with 400', async () => {
      await expect(history(mockUser, { limit: '-50' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it('should reject an unparseable limit with 400', async () => {
      await expect(history(mockUser, { limit: 'abc' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it('should default to 25 when no limit is provided', async () => {
      const result = await history();
      expect(result.meta.limit).toBe(25);
      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 26 }),
      );
    });

    it('preserves the original rejection for the global exception filter', async () => {
      const databaseFailure = new Error('DB error');
      controller['prisma'].audit_logs.findMany = jest
        .fn()
        .mockRejectedValue(databaseFailure);
      const user = { userId: 'u1', tenant_id: 't1' };
      await expect(history(user)).rejects.toBe(databaseFailure);
    });

    it('getImportHistory — user absent', async () => {
      await expect(
        controller.getImportHistory({}, reqWith(tenantWide), query()),
      ).rejects.toThrow(ForbiddenException);
    });

    it('getImportHistory — empty tenant_id is refused with a 403 without querying', async () => {
      await expect(history({ userId: '', tenant_id: '' })).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it('getImportHistory — missing tenant_id is refused with a 403 without querying', async () => {
      await expect(
        controller.getImportHistory(
          { userId: 'u1' },
          reqWith(tenantWide),
          query(),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it('getImportHistory — custom limit string', async () => {
      const result = await history(
        { userId: 'u1', tenant_id: 't1' },
        { limit: '50' },
      );
      expect(result.meta.limit).toBe(50);
    });

    it('getImportHistory — limit not a number', async () => {
      await expect(
        history({ userId: 'u1', tenant_id: 't1' }, { limit: 'abc' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('getImportHistory error non-Error fallback (L51)', async () => {
      prisma.audit_logs.findMany.mockRejectedValueOnce('string-error');
      const result = history({ userId: 'u1', tenant_id: 't1' });
      await expect(result).rejects.toBe('string-error');
    });

    it('propagates an import-history database failure instead of returning []', async () => {
      const databaseFailure = new Error('DB error');
      prisma.audit_logs.findMany.mockRejectedValue(databaseFailure);
      await expect(history()).rejects.toBe(databaseFailure);
      expect(loggerError).toHaveBeenCalledWith(
        'getImportHistory failed',
        'DB error',
      );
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

    it('should clean up test data in non-production', async () => {
      await withEnv('test', async () => {
        prisma.$transaction.mockResolvedValue([]);
        const result = await controller.cleanupTestData(
          mockUser,
          reqWith(tenantWide),
        );
        expect(result.success).toBe(true);
      });
    });

    it('should throw a 500 (without leaking detail) when $transaction rejects', async () => {
      await withEnv('test', async () => {
        prisma.$transaction.mockRejectedValue(
          new Error('Constraint violation'),
        );
        await expect(
          controller.cleanupTestData(mockUser, reqWith(tenantWide)),
        ).rejects.toThrow(InternalServerErrorException);
        await expect(
          controller.cleanupTestData(mockUser, reqWith(tenantWide)),
        ).rejects.toThrow('Test data cleanup failed');
      });
    });

    it('cleanupTestData — user absent', async () => {
      await withEnv('test', async () => {
        await expect(
          controller.cleanupTestData({}, reqWith(tenantWide)),
        ).rejects.toThrow(ForbiddenException);
      });
    });

    it('cleanupTestData — empty tenant_id is refused with a 403', async () => {
      await withEnv('test', async () => {
        await expect(
          controller.cleanupTestData(
            { userId: '', tenant_id: '' },
            reqWith(tenantWide),
          ),
        ).rejects.toThrow(ForbiddenException);
        expect(prisma.$transaction).not.toHaveBeenCalled();
      });
    });

    it('deletes only the caller tenant rows, in reverse dependency order, in one transaction', async () => {
      await withEnv('test', async () => {
        prisma.grades.deleteMany.mockReturnValue('grades-op');
        prisma.attendance_entries.deleteMany.mockReturnValue('attendance-op');
        prisma.invoices.deleteMany.mockReturnValue('invoices-op');
        prisma.$transaction.mockResolvedValue([]);

        const result = await controller.cleanupTestData(
          mockUser,
          reqWith(tenantWide),
        );

        expect(result).toEqual({
          success: true,
          message: 'Test data cleaned up',
        });
        const scoped = { where: { tenant_id: 'tenant-1' } };
        expect(prisma.grades.deleteMany).toHaveBeenCalledWith(scoped);
        expect(prisma.attendance_entries.deleteMany).toHaveBeenCalledWith(
          scoped,
        );
        expect(prisma.invoices.deleteMany).toHaveBeenCalledWith(scoped);
        expect(prisma.$transaction).toHaveBeenCalledTimes(1);
        expect(prisma.$transaction).toHaveBeenCalledWith([
          'grades-op',
          'attendance-op',
          'invoices-op',
        ]);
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

    it.each([
      ['absent user', {}],
      ['empty tenant_id', { userId: '', tenant_id: '' }],
    ])('refuses %s with a 403 and deletes nothing', async (_n, user) => {
      await withEnv('test', async () => {
        await expect(
          controller.cleanupTestData(user, reqWith(tenantWide)),
        ).rejects.toThrow(ForbiddenException);
        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(prisma.grades.deleteMany).not.toHaveBeenCalled();
      });
    });

    it('throws a 500 (without leaking detail) when $transaction rejects', async () => {
      await withEnv('test', async () => {
        prisma.$transaction.mockRejectedValue(
          new Error('Constraint violation'),
        );
        const attempt = controller.cleanupTestData(
          mockUser,
          reqWith(tenantWide),
        );
        await expect(attempt).rejects.toThrow(InternalServerErrorException);
        const error: InternalServerErrorException = await attempt.catch(
          (e) => e,
        );
        expect(error.getStatus()).toBe(500);
        expect(error.getResponse()).toMatchObject({
          message: 'Test data cleanup failed',
        });
        expect(JSON.stringify(error.getResponse())).not.toContain(
          'Constraint violation',
        );
        expect(error.message).not.toContain('Constraint violation');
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

  describe('OpenAPI contract', () => {
    const codes = (fn: unknown) =>
      Object.keys(
        Reflect.getMetadata('swagger/apiResponse', fn as object),
      ).sort();
    it('documents every status the handlers can produce', () => {
      expect(codes(AdminController.prototype.getImportHistory)).toEqual([
        '200',
        '400',
        '401',
        '403',
        '500',
      ]);
      expect(codes(AdminController.prototype.cleanupTestData)).toEqual([
        '200',
        '401',
        '403',
        '500',
      ]);
    });
  });
});
