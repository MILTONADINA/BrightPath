import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { createGlobalValidationPipe } from '../app-setup';
import { Prisma } from '@prisma/client';
import { DataImportLogController } from './data-import-log.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ImportLogDto } from './dto/import-log.dto';
import { PrismaService } from '../prisma/prisma.service';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('DataImportLogController', () => {
  let controller: DataImportLogController;

  const mockPrisma = {
    job_queue: { findFirst: jest.fn() },
    audit_logs: {
      create: jest.fn().mockResolvedValue({ id: 'a1' }),
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DataImportLogController],
      providers: [{ provide: PrismaService, useValue: mockPrisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<DataImportLogController>(DataImportLogController);
  });

  afterEach(() => jest.resetAllMocks());

  const thrown = async (attempt: Promise<unknown>): Promise<HttpException> => {
    try {
      await attempt;
    } catch (e) {
      if (e instanceof HttpException) return e;
      throw e;
    }
    throw new Error('expected the call to reject');
  };

  const mockReq = (
    user?: Record<string, unknown>,
    organizationScope: unknown = { tenantWide: true, organizationIds: [] },
  ) =>
    ({
      user: user ?? { sub: 'user-1', tenant_id: 'tenant-1' },
      organizationScope,
      ip: '10.0.0.2',
      headers: { 'user-agent': 'jest' },
    }) as any;

  const dto: ImportLogDto = {
    job_id: '11111111-1111-4111-8111-111111111111',
  };

  const completedJob = {
    id: dto.job_id,
    payload: {
      entityType: 'staff',
      fileName: 'server-owned.csv',
      result: { success: 8, failed: 2, errors: [] },
    },
  };

  const uniqueViolation = () =>
    new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
    });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('derives a mathematically consistent audit outcome from a completed server job', async () => {
    mockPrisma.job_queue.findFirst.mockResolvedValue(completedJob);
    mockPrisma.audit_logs.create.mockResolvedValue({ id: 'a1' });
    await controller.logImport(dto, mockReq());

    // INV-CONTRACT-035: the row is stored under the literal discriminant
    // GET /admin/import-history lists (not AuditService.record's
    // 'client.reported'). admin.controller.spec.ts asserts the same literals.
    expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith({
      data: {
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        action: 'import_staff',
        resource_type: 'import',
        resource_id: dto.job_id,
        status: 'success',
        ip_address: '10.0.0.2',
        user_agent: 'jest',
        changes: {
          import_type: 'staff',
          file_name: 'server-owned.csv',
          records_total: 10,
          records_success: 8,
          records_failed: 2,
        },
      },
    });
  });

  describe('DTO boundary (production ValidationPipe)', () => {
    beforeEach(() => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    });
    const pipe = () => createGlobalValidationPipe(new Logger('spec'));
    const body = (value: Record<string, unknown>) =>
      pipe().transform(value, { type: 'body', metatype: ImportLogDto });

    it('rejects client-authored outcomes with 400 naming each field', async () => {
      const error = await thrown(
        body({
          job_id: dto.job_id,
          import_type: 'staff',
          records_total: 1,
          records_success: 1,
          records_failed: 1,
        }),
      );
      expect(error).toBeInstanceOf(BadRequestException);
      expect(error.getStatus()).toBe(400);
      const fields = (
        error.getResponse() as { errors: { field: string }[] }
      ).errors.map((e) => e.field);
      expect(fields).toEqual(
        expect.arrayContaining([
          'import_type',
          'records_total',
          'records_success',
          'records_failed',
        ]),
      );
    });

    it('rejects the legacy portal log_history body with 400 naming action and job_id', async () => {
      const error = await thrown(
        body({
          action: 'log_history',
          import_type: 'students',
          file_name: 'Manual Import',
          records_total: 1,
          records_success: 1,
          records_failed: 0,
        }),
      );
      expect(error).toBeInstanceOf(BadRequestException);
      const fields = (
        error.getResponse() as { errors: { field: string }[] }
      ).errors.map((e) => e.field);
      expect(fields).toEqual(expect.arrayContaining(['job_id', 'action']));
    });

    it('accepts exactly the portal body { job_id }', async () => {
      await expect(body({ job_id: dto.job_id })).resolves.toMatchObject({
        job_id: dto.job_id,
      });
    });

    it('rejects a job_id that is not a UUID with 400', async () => {
      const error = await thrown(body({ job_id: 'not-a-uuid' }));
      expect(error).toBeInstanceOf(BadRequestException);
      expect(error.getResponse()).toMatchObject({
        message: 'Validation failed',
        errors: [{ field: 'job_id' }],
      });
    });
  });

  it('binds the job to the JWT tenant AND to the caller who enqueued it', async () => {
    mockPrisma.job_queue.findFirst.mockResolvedValue(null);

    const error = await thrown(
      controller.logImport(dto, mockReq({ sub: 'u2', tenant_id: 'real' })),
    );
    expect(error).toBeInstanceOf(NotFoundException);
    expect(error.getStatus()).toBe(404);
    expect(error.getResponse()).toMatchObject({
      statusCode: 404,
      message: 'Completed import job not found',
    });

    expect(mockPrisma.job_queue.findFirst).toHaveBeenCalledWith({
      where: {
        id: dto.job_id,
        tenant_id: 'real',
        queue: 'import',
        status: 'completed',
        payload: { path: ['userId'], equals: 'u2' },
      },
      select: { id: true, payload: true },
    });
    expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
  });

  // The read route (GET /admin/import-history) is tenant-wide only, so the
  // write route must be too: a school-scoped admin may not mint a row that only
  // tenant-wide admins can read.
  it.each([
    ['a school-scoped admin', { tenantWide: false, organizationIds: ['s1'] }],
    ['a caller with no resolved scope', null],
  ])('refuses %s with 403 before any lookup or write', async (_n, scope) => {
    const error = await thrown(
      controller.logImport(dto, mockReq(undefined, scope)),
    );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error.getStatus()).toBe(403);
    expect(error.getResponse()).toMatchObject({
      statusCode: 403,
      message: 'Tenant-wide authority is required to record an import',
    });
    expect(mockPrisma.job_queue.findFirst).not.toHaveBeenCalled();
    expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it.each([
    ['no user', undefined, ForbiddenException, 403, 'Tenant context required'],
    [
      'no tenant',
      { sub: 'user-1' },
      ForbiddenException,
      403,
      'Tenant context required',
    ],
    [
      'no subject',
      { tenant_id: 'tenant-1' },
      UnauthorizedException,
      401,
      'Authenticated actor required',
    ],
    [
      'an empty tenant',
      { sub: 'user-1', tenant_id: '' },
      ForbiddenException,
      403,
      'Tenant context required',
    ],
  ] as const)(
    'refuses %s with the shared identity status before any lookup or write',
    async (_n, user, exception, statusCode, message) => {
      const req = { ...mockReq(), user };
      const error = await thrown(controller.logImport(dto, req));
      expect(error).toBeInstanceOf(exception);
      expect(error.getStatus()).toBe(statusCode);
      expect(error.getResponse()).toMatchObject({
        statusCode,
        message,
      });
      expect(mockPrisma.job_queue.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
    },
  );

  it('refuses a completed row whose durable result is malformed', async () => {
    mockPrisma.job_queue.findFirst.mockResolvedValue({
      id: dto.job_id,
      payload: {
        entityType: 'students',
        result: { success: 1, failed: 1 },
      },
    });

    const error = await thrown(controller.logImport(dto, mockReq()));
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(error.getStatus()).toBe(422);
    expect(error.getResponse()).toMatchObject({
      statusCode: 422,
      message: 'Completed import job has no valid server result',
    });
    expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
  });

  describe('idempotency (unique index uq_audit_logs_import_job)', () => {
    it('returns the row already recorded when the insert hits the unique index', async () => {
      mockPrisma.job_queue.findFirst.mockResolvedValue(completedJob);
      mockPrisma.audit_logs.create.mockRejectedValue(uniqueViolation());
      mockPrisma.audit_logs.findFirst.mockResolvedValue({ id: 'first' });

      await expect(controller.logImport(dto, mockReq())).resolves.toEqual({
        id: 'first',
      });
      expect(mockPrisma.audit_logs.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.audit_logs.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          resource_type: 'import',
          resource_id: dto.job_id,
          action: { startsWith: 'import_' },
        },
      });
    });

    it('rethrows any other write failure', async () => {
      const outage = new Error('connection lost');
      mockPrisma.job_queue.findFirst.mockResolvedValue(completedJob);
      mockPrisma.audit_logs.create.mockRejectedValue(outage);

      await expect(controller.logImport(dto, mockReq())).rejects.toBe(outage);
      expect(mockPrisma.audit_logs.findFirst).not.toHaveBeenCalled();
    });

    it('answers 409 (not a raw 500) when the winning row cannot be found', async () => {
      const violation = uniqueViolation();
      mockPrisma.job_queue.findFirst.mockResolvedValue(completedJob);
      mockPrisma.audit_logs.create.mockRejectedValue(violation);
      mockPrisma.audit_logs.findFirst.mockResolvedValue(null);

      const error = await thrown(controller.logImport(dto, mockReq()));
      expect(error).toBeInstanceOf(ConflictException);
      expect(error.getStatus()).toBe(409);
      expect(error.cause).toBe(violation);
    });
  });

  it('documents every status the handler can produce', () => {
    const responses = Reflect.getMetadata(
      'swagger/apiResponse',
      DataImportLogController.prototype.logImport,
    );
    expect(Object.keys(responses).sort()).toEqual([
      '201',
      '400',
      '401',
      '403',
      '404',
      '409',
      '422',
      '500',
    ]);
  });

  it('pins POST /data/import/log to the admin roles (INV-SEC-003)', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      DataImportLogController.prototype.logImport,
    );
    expect([...roles].sort()).toEqual(
      [UserRole.ADMIN, UserRole.PLATFORM_ADMIN, UserRole.SCHOOL_ADMIN].sort(),
    );
    const guards: unknown[] = Reflect.getMetadata(
      '__guards__',
      DataImportLogController,
    );
    expect(guards).toEqual([SupabaseGuard, RolesGuard]);
  });
});
