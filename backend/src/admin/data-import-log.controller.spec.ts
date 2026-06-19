import { Test, TestingModule } from '@nestjs/testing';
import { DataImportLogController } from './data-import-log.controller';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ImportLogDto } from './dto/import-log.dto';

describe('DataImportLogController', () => {
  let controller: DataImportLogController;

  const mockAuditService = {
    record: jest.fn().mockResolvedValue({ id: 'a1' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DataImportLogController],
      providers: [{ provide: AuditService, useValue: mockAuditService }],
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
    action: 'log_history',
    import_type: 'staff',
    file_name: 'Manual Import',
    records_total: 10,
    records_success: 8,
    records_failed: 2,
  };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('persists an import_<type> audit entry with the record counts', async () => {
    await controller.logImport(dto, mockReq());

    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'import_staff',
        resourceType: 'import',
        changes: expect.objectContaining({
          import_type: 'staff',
          file_name: 'Manual Import',
          records_total: 10,
          records_success: 8,
          records_failed: 2,
        }),
      }),
    );
  });

  it('derives tenant_id from the JWT (ignores any body-supplied tenant)', async () => {
    const forged = { ...dto, tenant_id: 'attacker' } as unknown as ImportLogDto;
    await controller.logImport(
      forged,
      mockReq({ sub: 'u2', tenant_id: 'real' }),
    );

    expect(mockAuditService.record.mock.calls[0][0].tenantId).toBe('real');
  });
});
