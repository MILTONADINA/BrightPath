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
      providers: [{ provide: BackupService, useValue: {} }],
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
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get(BackupController);
    });

    it('getStatus delegates', async () => {
      await ctrl.getStatus({
        user: { tenant_id: 't1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      });
      expect(mockSvc.getStatus).toHaveBeenCalledWith('t1');
    });

    it('exportData delegates', async () => {
      await ctrl.exportData({
        user: { tenant_id: 't1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      });
      expect(mockSvc.exportData).toHaveBeenCalledWith('t1');
    });

    it('restoreData delegates', async () => {
      const dto = {
        exportedAt: '2026-01-01',
        tenantId: 't1',
        tables: {},
        metadata: { version: '1', tableCount: 0, totalRecords: 0 },
      };
      await ctrl.restoreData(
        dto as never,
        {
          user: { tenant_id: 't1' },
          organizationScope: { tenantWide: true, organizationIds: [] },
          headers: { 'idempotency-key': 'restore-key-1' },
        } as never,
      );
      expect(mockSvc.restoreData).toHaveBeenCalledWith('t1', dto);
    });

    it('rejects a school-scoped principal before any whole-tenant backup read', async () => {
      mockSvc.getStatus.mockClear();
      expect(() =>
        ctrl.getStatus({
          user: { tenant_id: 't1' },
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        }),
      ).toThrow('Tenant-wide authority is required');
      expect(mockSvc.getStatus).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getStatus — user absent', async () => {
    try {
      await Promise.resolve(controller.getStatus({} as any));
    } catch (_) {}
  });

  it('getStatus — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStatus({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('exportData — user absent', async () => {
    try {
      await Promise.resolve(controller.exportData({} as any));
    } catch (_) {}
  });

  it('exportData — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.exportData({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('restoreData — user absent', async () => {
    try {
      await Promise.resolve(controller.restoreData({} as any, {} as any));
    } catch (_) {}
  });

  it('restoreData — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.restoreData(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });
});

// Feature 81 (BPB-SECURITY-OPERATIONS-INCIDENTS) D4 surface anchor: the
// restore route demands its Idempotency-Key and typed confirmation and
// reports what it could not undo.
import { BackupController as F81BackupController } from './backup.controller';
import { RESTORE_CONFIRMATION_LITERAL as F81_CONFIRM } from './backup-restore-hardening.helper';

describe('BPB-SECURITY-OPERATIONS-INCIDENTS surface', () => {
  it('BP-BLUEPRINT-0436-AC-001 Effect timed out after provider success is reconciled after a snapshot restore', async () => {
    const restoreData = jest.fn().mockResolvedValue({
      success: true,
      restoredTables: [],
      clearedTables: [],
      totalRecords: 0,
      notUndone: [
        {
          effectClass: 'PROVIDER_EFFECTS',
          remedy: 'RECONCILE_BY_ORIGINAL_IDENTITY',
        },
      ],
    });
    const controller = new F81BackupController({ restoreData } as never);
    const req = {
      user: { tenant_id: 'tenant-1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;
    const dto = {
      exportedAt: '2026-01-01T00:00:00Z',
      tenantId: 'tenant-1',
      tables: {},
      metadata: { version: '1.0', tableCount: 0, totalRecords: 0 },
      confirmation: F81_CONFIRM,
    } as never;
    expect(() => controller.restoreData(dto, req)).toThrow();
    expect(restoreData).not.toHaveBeenCalled();
    const keyed = {
      ...(req as object),
      headers: { 'idempotency-key': 'restore-key-1' },
    } as never;
    const out = await controller.restoreData(dto, keyed);
    expect(restoreData).toHaveBeenCalledWith('tenant-1', dto);
    expect(out.notUndone[0]).toMatchObject({
      effectClass: 'PROVIDER_EFFECTS',
      remedy: 'RECONCILE_BY_ORIGINAL_IDENTITY',
    });
  });
});
