import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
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

  // ── syncTable (POST /sync/:table — legacy PWA) ─────────────────────

  describe('syncTable', () => {
    it('should call handleSyncPush for legacy PWA sync', async () => {
      mockHelper.touchUpdatedAtSafe.mockResolvedValue(undefined);
      const data = { id: 'rec-1' } as any;
      const result = await controller.syncTable(mockReq, 'classes', data);
      expect(result).toEqual({ success: true });
      expect(mockHelper.touchUpdatedAtSafe).toHaveBeenCalled();
    });

    it('should throw BadRequestException for disallowed table via legacy route', async () => {
      const data = { id: 'rec-1' } as any;
      await expect(
        controller.syncTable(mockReq, 'invoices', data),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when tenant_id is missing', async () => {
      const data = { id: 'rec-1' } as any;
      await expect(
        controller.syncTable(mockReqNoTenant, 'grades', data),
      ).rejects.toThrow(BadRequestException);
    });

    it('should return success when no id provided (no update needed)', async () => {
      const data = {} as any;
      const result = await controller.syncTable(mockReq, 'grades', data);
      expect(result).toEqual({ success: true });
      expect(mockHelper.touchUpdatedAtSafe).not.toHaveBeenCalled();
    });

    it('should throw a 500 when db operation throws Error (queue must retry)', async () => {
      mockHelper.touchUpdatedAtSafe.mockRejectedValue(new Error('DB error'));
      const data = { id: 'rec-1' } as any;
      await expect(
        controller.syncTable(mockReq, 'grades', data),
      ).rejects.toThrow(InternalServerErrorException);
      mockHelper.touchUpdatedAtSafe.mockRejectedValue(new Error('DB error'));
      await expect(
        controller.syncTable(mockReq, 'grades', data),
      ).rejects.toThrow('DB error');
    });

    it('throws with string fallback when non-Error is thrown', async () => {
      mockHelper.touchUpdatedAtSafe.mockRejectedValue('string error');
      const data = { id: 'rec-1' } as any;
      await expect(
        controller.syncTable(mockReq, 'grades', data),
      ).rejects.toThrow('Sync failed');
    });
  });
});
