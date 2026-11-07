import { Test, TestingModule } from '@nestjs/testing';
import { DataImportLogController } from './data-import-log.controller';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * Producer side of the import-history contract. Uses the REAL AuditService so
 * the assertion is on the audit_logs row that is actually persisted: the
 * import-history reader filters on resource_type 'import' and action prefix
 * 'import_', so any other shape is an import that never appears in history.
 */
describe('DataImportLogController -> audit_logs row (import-history producer)', () => {
  let controller: DataImportLogController;
  const JOB_ID = '11111111-1111-4111-8111-111111111111';
  const mockPrisma = {
    job_queue: { findFirst: jest.fn() },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'a1' }) },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DataImportLogController],
      providers: [
        AuditService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<DataImportLogController>(DataImportLogController);
  });

  afterEach(() => jest.clearAllMocks());

  it('persists the server-derived outcome under the action/resource the reader filters on', async () => {
    mockPrisma.job_queue.findFirst.mockResolvedValue({
      id: JOB_ID,
      payload: {
        entityType: 'staff',
        fileName: 'server-owned.csv',
        result: { success: 8, failed: 2, errors: [] },
      },
    });

    await controller.logImport({ job_id: JOB_ID }, {
      user: { sub: 'user-1', tenant_id: 'tenant-1' },
      ip: '10.0.0.2',
      headers: { 'user-agent': 'jest' },
    } as any);

    expect(mockPrisma.audit_logs.create).toHaveBeenCalledTimes(1);
    const data = mockPrisma.audit_logs.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 'tenant-1',
      user_id: 'user-1',
      action: 'import_staff',
      resource_type: 'import',
      resource_id: JOB_ID,
      status: 'success',
      changes: expect.objectContaining({
        import_type: 'staff',
        file_name: 'server-owned.csv',
        records_total: 10,
        records_success: 8,
        records_failed: 2,
      }),
    });
    expect(data.action.startsWith('import_')).toBe(true);
    expect(data.action).not.toBe('client.reported');
  });
});
