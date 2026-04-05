import { Test, TestingModule } from '@nestjs/testing';
import { BackupController } from './backup.controller';
import { BackupService } from './backup.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('BackupController', () => {
  let controller: BackupController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BackupController],
      providers: [
        { provide: BackupService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<BackupController>(BackupController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('endpoint delegation', () => {
    const mockSvc = {
      getStatus: jest.fn().mockResolvedValue({ lastBackupAt: null }),
      exportData: jest.fn().mockResolvedValue({ exportedAt: '2026-01-01' }),
      restoreData: jest.fn().mockResolvedValue({ success: true }),
    };
    let ctrl;
    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [BackupController],
        providers: [{ provide: BackupService, useValue: mockSvc }],
      })
        .overrideGuard(SupabaseGuard).useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard).useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get(BackupController);
    });

    it('getStatus delegates', async () => {
      await ctrl.getStatus({ user: { tenant_id: 't1' } });
      expect(mockSvc.getStatus).toHaveBeenCalledWith('t1');
    });

    it('exportData delegates', async () => {
      await ctrl.exportData({ user: { tenant_id: 't1' } });
      expect(mockSvc.exportData).toHaveBeenCalledWith('t1');
    });

    it('restoreData delegates', async () => {
      const dto = { exportedAt: '2026-01-01', tenantId: 't1', tables: {}, metadata: { version: '1', tableCount: 0, totalRecords: 0 } };
      await ctrl.restoreData(dto, { user: { tenant_id: 't1' } });
      expect(mockSvc.restoreData).toHaveBeenCalledWith('t1', dto);
    });
  });

});
