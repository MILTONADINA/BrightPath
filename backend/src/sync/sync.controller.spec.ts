import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SyncController } from './sync.controller';
import { SyncHelperService } from './sync-helper.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SyncController', () => {
  let controller: SyncController;

  const mockHelper = {
    touchUpdatedAtSafe: jest.fn(),
    softDeleteSafe: jest.fn(),
    queryTableSafe: jest.fn(),
  };

  const mockReq = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
  const mockReqNoTenant = {
    user: { sub: 'user-1', tenant_id: undefined },
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SyncController],
      providers: [{ provide: SyncHelperService, useValue: mockHelper }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SyncController>(SyncController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ── syncRecordCreate (POST /sync/record/:table) ────────────────────

  describe('syncRecordCreate', () => {
    it('should return success for allowed table with id', async () => {
      mockHelper.touchUpdatedAtSafe.mockResolvedValue(undefined);
      const data = { id: 'rec-1' } as any;
      const result = await controller.syncRecordCreate(
        mockReq,
        'attendance_records',
        data,
      );
      expect(result).toEqual({ success: true });
    });

    it('should throw BadRequestException for disallowed table', async () => {
      const data = { id: 'rec-1' } as any;
      await expect(
        controller.syncRecordCreate(mockReq, 'payments', data),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when tenant_id is missing', async () => {
      const data = { id: 'rec-1' } as any;
      await expect(
        controller.syncRecordCreate(mockReqNoTenant, 'grades', data),
      ).rejects.toThrow(BadRequestException);
    });

    it('should return success when no id provided (no update needed)', async () => {
      const data = {} as any;
      const result = await controller.syncRecordCreate(mockReq, 'grades', data);
      expect(result).toEqual({ success: true });
      expect(mockHelper.touchUpdatedAtSafe).not.toHaveBeenCalled();
    });

    it('should return failure when db operation throws Error', async () => {
      mockHelper.touchUpdatedAtSafe.mockRejectedValue(new Error('DB error'));
      const data = { id: 'rec-1' } as any;
      const result = await controller.syncRecordCreate(mockReq, 'grades', data);
      expect(result).toEqual({ success: false, error: 'DB error' });
    });

    it('returns string fallback when non-Error is thrown', async () => {
      mockHelper.touchUpdatedAtSafe.mockRejectedValue('string error');
      const data = { id: 'rec-1' } as any;
      const result = await controller.syncRecordCreate(mockReq, 'grades', data);
      expect(result).toEqual({ success: false, error: 'Sync failed' });
    });
  });

  // ── syncRecordUpdate (PATCH /sync/record/:table/:id) ───────────────

  describe('syncRecordUpdate', () => {
    it('should call handleSyncPush with merged id', async () => {
      mockHelper.touchUpdatedAtSafe.mockResolvedValue(undefined);
      const data = {} as any;
      const result = await controller.syncRecordUpdate(
        mockReq,
        'students',
        'stu-1',
        data,
      );
      expect(result).toEqual({ success: true });
      expect(mockHelper.touchUpdatedAtSafe).toHaveBeenCalled();
    });
  });

  // ── syncRecordDelete (DELETE /sync/record/:table/:id) ───────────────

  describe('syncRecordDelete', () => {
    it('should soft-delete for allowed table', async () => {
      mockHelper.softDeleteSafe.mockResolvedValue(undefined);
      const result = await controller.syncRecordDelete(
        mockReq,
        'attendance_records',
        'rec-1',
      );
      expect(result).toEqual({ success: true });
      expect(mockHelper.softDeleteSafe).toHaveBeenCalled();
    });

    it('should throw BadRequestException for disallowed table', async () => {
      await expect(
        controller.syncRecordDelete(mockReq, 'payments', 'rec-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when tenant_id is missing', async () => {
      await expect(
        controller.syncRecordDelete(mockReqNoTenant, 'grades', 'rec-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should return failure when soft delete throws', async () => {
      mockHelper.softDeleteSafe.mockRejectedValue(new Error('Delete failed'));
      const result = await controller.syncRecordDelete(
        mockReq,
        'grades',
        'rec-1',
      );
      expect(result).toEqual({ success: false, error: 'Delete failed' });
    });

    it('returns string fallback when non-Error is thrown', async () => {
      mockHelper.softDeleteSafe.mockRejectedValue('string error');
      const result = await controller.syncRecordDelete(
        mockReq,
        'grades',
        'rec-1',
      );
      expect(result).toEqual({ success: false, error: 'Sync delete failed' });
    });

    it('should soft-delete students', async () => {
      mockHelper.softDeleteSafe.mockResolvedValue(undefined);
      expect(
        await controller.syncRecordDelete(mockReq, 'students', 'id1'),
      ).toEqual({ success: true });
    });

    it('should soft-delete classes', async () => {
      mockHelper.softDeleteSafe.mockResolvedValue(undefined);
      expect(
        await controller.syncRecordDelete(mockReq, 'classes', 'id1'),
      ).toEqual({ success: true });
    });
  });

  // ── syncTable (POST /sync/:table — legacy PWA) ─────────────────────

  describe('syncTable', () => {
    it('should call handleSyncPush for legacy PWA sync', async () => {
      mockHelper.touchUpdatedAtSafe.mockResolvedValue(undefined);
      const data = { id: 'rec-1' } as any;
      const result = await controller.syncTable(mockReq, 'classes', data);
      expect(result).toEqual({ success: true });
    });

    it('should throw BadRequestException for disallowed table via legacy route', async () => {
      const data = { id: 'rec-1' } as any;
      await expect(
        controller.syncTable(mockReq, 'invoices', data),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
