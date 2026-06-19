import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SyncOfflineController } from './sync-offline.controller';
import { SyncHelperService } from './sync-helper.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SyncOfflineController', () => {
  let controller: SyncOfflineController;

  const mockHelper = {
    queryTableSafe: jest.fn(),
  };

  const mockReq = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
  const mockReqNoTenant = {
    user: { sub: 'user-1', tenant_id: undefined },
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SyncOfflineController],
      providers: [{ provide: SyncHelperService, useValue: mockHelper }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SyncOfflineController>(SyncOfflineController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getOfflinePack', () => {
    it('should return data for allowed tables', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([{ id: '1' }]);
      const data = { tables: ['students', 'classes'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('lastSync');
      expect(result.data.students).toEqual([{ id: '1' }]);
      expect(result.data.classes).toEqual([{ id: '1' }]);
    });

    it('should skip tables not in allowed read list', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([]);
      const data = { tables: ['students', 'payments'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data).not.toHaveProperty('payments');
    });

    it('should also skip attendance_records (not in read list)', async () => {
      const data = { tables: ['attendance_records'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data).not.toHaveProperty('attendance_records');
      expect(mockHelper.queryTableSafe).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when tenant_id is missing', async () => {
      const data = { tables: ['students'] };
      await expect(
        controller.getOfflinePack(mockReqNoTenant, data as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should pass since parameter for incremental sync', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([]);
      const data = { tables: ['students'], since: '2026-01-01T00:00:00Z' };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data.students).toEqual([]);
      expect(mockHelper.queryTableSafe).toHaveBeenCalledWith(
        'students',
        'tenant-1',
        expect.any(Date),
      );
    });

    it('should pass null since when not provided', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([]);
      const data = { tables: ['subjects'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data.subjects).toEqual([]);
      expect(mockHelper.queryTableSafe).toHaveBeenCalledWith(
        'subjects',
        'tenant-1',
        null,
      );
    });

    it('R6-23: must NOT mask a failed table as empty data + must NOT advance the cursor', async () => {
      mockHelper.queryTableSafe.mockRejectedValue(new Error('Query error'));
      const data = { tables: ['students'] };
      const result: any = await controller.getOfflinePack(mockReq, data as any);
      // Failed table is absent (not [] — that would be indistinguishable from
      // "tenant has no students" and would silently overwrite cached rows).
      expect(result.data).not.toHaveProperty('students');
      // Cursor must NOT advance on partial failure.
      expect(result).not.toHaveProperty('lastSync');
      // The failure must be surfaced to the client.
      expect(result.partial).toBe(true);
      expect(result.failedTables).toEqual(['students']);
    });

    it('R6-23: a mid-batch table failure does not poison the cursor for the whole pack', async () => {
      mockHelper.queryTableSafe
        .mockResolvedValueOnce([{ id: 's1' }]) // students ok
        .mockRejectedValueOnce(new Error('timeout')); // classes fails
      const data = { tables: ['students', 'classes'] };
      const result: any = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data.students).toEqual([{ id: 's1' }]);
      expect(result.data).not.toHaveProperty('classes');
      expect(result).not.toHaveProperty('lastSync');
      expect(result.partial).toBe(true);
      expect(result.failedTables).toEqual(['classes']);
    });

    it('R6-23: advances the cursor only when every requested table succeeds', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([{ id: '1' }]);
      const data = { tables: ['students', 'staff'] };
      const result: any = await controller.getOfflinePack(mockReq, data as any);
      expect(result).toHaveProperty('lastSync');
      expect(result).not.toHaveProperty('partial');
      expect(result).not.toHaveProperty('failedTables');
    });

    it('should handle staff table', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([{ id: 'staff-1' }]);
      const data = { tables: ['staff'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data.staff).toEqual([{ id: 'staff-1' }]);
    });
  });
});
