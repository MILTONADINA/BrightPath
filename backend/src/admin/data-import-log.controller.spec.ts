import { Test, TestingModule } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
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
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'a1' }) },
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

  afterEach(() => jest.clearAllMocks());

  const mockReq = (user?: Record<string, unknown>) =>
    ({
      user: user ?? { sub: 'user-1', tenant_id: 'tenant-1' },
      ip: '10.0.0.2',
      headers: { 'user-agent': 'jest' },
    }) as any;

  const dto: ImportLogDto = {
    job_id: '11111111-1111-4111-8111-111111111111',
  };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('derives a mathematically consistent audit outcome from a completed server job', async () => {
    mockPrisma.job_queue.findFirst.mockResolvedValue({
      id: dto.job_id,
      payload: {
        entityType: 'staff',
        fileName: 'server-owned.csv',
        result: { success: 8, failed: 2, errors: [] },
      },
    });
    await controller.logImport(dto, mockReq());

    // INV-CONTRACT-035: the row is stored under the action GET
    // /admin/import-history lists (not AuditService.record's 'client.reported').
    expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        action: 'import_staff',
        resource_type: 'import',
        resource_id: dto.job_id,
        status: 'success',
        changes: expect.objectContaining({
          import_type: 'staff',
          file_name: 'server-owned.csv',
          records_total: 10,
          records_success: 8,
          records_failed: 2,
        }),
      }),
    });
  });

  it('rejects client-authored outcomes at the DTO boundary', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    await expect(
      pipe.transform(
        {
          job_id: dto.job_id,
          import_type: 'staff',
          records_total: 1,
          records_success: 1,
          records_failed: 1,
        },
        { type: 'body', metatype: ImportLogDto },
      ),
    ).rejects.toMatchObject({
      response: {
        message: expect.arrayContaining([
          'property records_total should not exist',
          'property records_success should not exist',
          'property records_failed should not exist',
        ]),
      },
    });
  });

  it('requires the completed job to belong to the JWT tenant', async () => {
    mockPrisma.job_queue.findFirst.mockResolvedValue(null);

    await expect(
      controller.logImport(dto, mockReq({ sub: 'u2', tenant_id: 'real' })),
    ).rejects.toThrow('Completed import job not found');

    expect(mockPrisma.job_queue.findFirst).toHaveBeenCalledWith({
      where: {
        id: dto.job_id,
        tenant_id: 'real',
        queue: 'import',
        status: 'completed',
      },
      select: { id: true, payload: true },
    });
    expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses a completed row whose durable result is malformed', async () => {
    mockPrisma.job_queue.findFirst.mockResolvedValue({
      id: dto.job_id,
      payload: {
        entityType: 'students',
        result: { success: 1, failed: 1 },
      },
    });

    await expect(controller.logImport(dto, mockReq())).rejects.toThrow(
      'Completed import job has no valid server result',
    );
    expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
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
