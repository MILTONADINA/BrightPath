import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SyncController } from './sync.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SyncController', () => {
  let controller: SyncController;

  const mockPrisma = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };

  const mockReq = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
  const mockReqNoTenant = { user: { sub: 'user-1', tenant_id: undefined } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SyncController],
      providers: [
        { provide: PrismaService, useValue: mockPrisma },
      ],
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

  // ── getOfflinePack ──────────────────────────────────────────────────

  describe('getOfflinePack', () => {
    it('should return data for allowed tables', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ id: '1' }]);
      const data = { tables: ['students', 'classes'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('lastSync');
      expect(result.data.students).toEqual([{ id: '1' }]);
      expect(result.data.classes).toEqual([{ id: '1' }]);
    });

    it('should skip tables not in allowed list', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const data = { tables: ['students', 'payments'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data).not.toHaveProperty('payments');
    });

    it('should throw BadRequestException when tenant_id is missing', async () => {
      const data = { tables: ['students'] };
      await expect(controller.getOfflinePack(mockReqNoTenant, data as any)).rejects.toThrow(BadRequestException);
    });

    it('should pass since parameter for incremental sync', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const data = { tables: ['students'], since: '2026-01-01T00:00:00Z' };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data.students).toEqual([]);
      // $queryRaw should have been called (with since-based query)
      expect(mockPrisma.$queryRaw).toHaveBeenCalled();
    });

    it('should return empty array when query fails for a table', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('Query error'));
      const data = { tables: ['students'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data.students).toEqual([]);
    });
  });

  // ── syncRecordCreate (POST /sync/record/:table) ────────────────────

  describe('syncRecordCreate', () => {
    it('should return success for allowed table with id', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      const data = { id: 'rec-1' } as any;
      const result = await controller.syncRecordCreate(mockReq, 'attendance_records', data);
      expect(result).toEqual({ success: true });
    });

    it('should throw BadRequestException for disallowed table', async () => {
      const data = { id: 'rec-1' } as any;
      await expect(controller.syncRecordCreate(mockReq, 'payments', data)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when tenant_id is missing', async () => {
      const data = { id: 'rec-1' } as any;
      await expect(controller.syncRecordCreate(mockReqNoTenant, 'grades', data)).rejects.toThrow(BadRequestException);
    });

    it('should return success when no id provided (no update needed)', async () => {
      const data = {} as any;
      const result = await controller.syncRecordCreate(mockReq, 'grades', data);
      expect(result).toEqual({ success: true });
    });

    it('should return failure when db operation throws', async () => {
      mockPrisma.$executeRaw.mockRejectedValue(new Error('DB error'));
      const data = { id: 'rec-1' } as any;
      const result = await controller.syncRecordCreate(mockReq, 'grades', data);
      expect(result).toEqual({ success: false, error: 'DB error' });
    });
  });

  // ── syncRecordUpdate (PATCH /sync/record/:table/:id) ───────────────

  describe('syncRecordUpdate', () => {
    it('should call handleSyncPush with merged id', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      const data = {} as any;
      const result = await controller.syncRecordUpdate(mockReq, 'students', 'stu-1', data);
      expect(result).toEqual({ success: true });
      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
    });
  });

  // ── syncRecordDelete (DELETE /sync/record/:table/:id) ───────────────

  describe('syncRecordDelete', () => {
    it('should soft-delete for allowed table', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      const result = await controller.syncRecordDelete(mockReq, 'attendance_records', 'rec-1');
      expect(result).toEqual({ success: true });
      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
    });

    it('should throw BadRequestException for disallowed table', async () => {
      await expect(controller.syncRecordDelete(mockReq, 'payments', 'rec-1')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when tenant_id is missing', async () => {
      await expect(controller.syncRecordDelete(mockReqNoTenant, 'grades', 'rec-1')).rejects.toThrow(BadRequestException);
    });

    it('should return failure when soft delete throws', async () => {
      mockPrisma.$executeRaw.mockRejectedValue(new Error('Delete failed'));
      const result = await controller.syncRecordDelete(mockReq, 'grades', 'rec-1');
      expect(result).toEqual({ success: false, error: 'Delete failed' });
    });
  });

  // ── syncTable (POST /sync/:table — legacy PWA) ─────────────────────

  describe('syncTable', () => {
    it('should call handleSyncPush for legacy PWA sync', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      const data = { id: 'rec-1' } as any;
      const result = await controller.syncTable(mockReq, 'classes', data);
      expect(result).toEqual({ success: true });
    });

    it('should throw BadRequestException for disallowed table via legacy route', async () => {
      const data = { id: 'rec-1' } as any;
      await expect(controller.syncTable(mockReq, 'invoices', data)).rejects.toThrow(BadRequestException);
    });
  });

  describe('queryTableSafe - subjects and staff', () => {
    it('should query subjects table', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ id: 'subj-1' }]);
      const result = await controller.getOfflinePack(mockReq, { tables: ['subjects'] });
      expect(result.data.subjects).toEqual([{ id: 'subj-1' }]);
    });

    it('should query staff table', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ id: 'staff-1' }]);
      const result = await controller.getOfflinePack(mockReq, { tables: ['staff'] });
      expect(result.data.staff).toEqual([{ id: 'staff-1' }]);
    });
  });

  describe('syncRecordDelete - all tables', () => {
    it('should soft-delete students', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      expect(await controller.syncRecordDelete(mockReq, 'students', 'id1')).toEqual({ success: true });
    });

    it('should soft-delete classes', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      expect(await controller.syncRecordDelete(mockReq, 'classes', 'id1')).toEqual({ success: true });
    });
  });


  // ========== BRANCH COVERAGE — real arms ==========

  describe('queryTableSafe with since (L191/195/199 arm=0)', () => {
    it('queries students with since date', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ id: 's1' }]);
      const result = await controller.getOfflinePack(mockReq, {
        tables: ['students'], since: '2025-01-01T00:00:00Z',
      } as any);
      expect(result.data.students).toEqual([{ id: 's1' }]);
    });

    it('queries classes with since date', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ id: 'c1' }]);
      const result = await controller.getOfflinePack(mockReq, {
        tables: ['classes'], since: '2025-06-01T00:00:00Z',
      } as any);
      expect(result.data.classes).toEqual([{ id: 'c1' }]);
    });

    it('queries subjects with since date', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const result = await controller.getOfflinePack(mockReq, {
        tables: ['subjects'], since: '2025-06-01T00:00:00Z',
      } as any);
      expect(result.data.subjects).toEqual([]);
    });

    it('queries staff with since date', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const result = await controller.getOfflinePack(mockReq, {
        tables: ['staff'], since: '2025-06-01T00:00:00Z',
      } as any);
      expect(result.data.staff).toEqual([]);
    });
  });

  describe('syncRecordDelete with non-Error thrown (L156 arm=1)', () => {
    it('returns string fallback when non-Error is thrown', async () => {
      mockPrisma.$executeRaw.mockRejectedValue('string error');
      const result = await controller.syncRecordDelete(mockReq, 'grades', 'rec-1');
      expect(result).toEqual({ success: false, error: 'Sync delete failed' });
    });
  });

  describe('handleSyncPush with non-Error thrown (L274 arm=1)', () => {
    it('returns string fallback when non-Error is thrown', async () => {
      mockPrisma.$executeRaw.mockRejectedValue('string error');
      const data = { id: 'rec-1' } as any;
      const result = await controller.syncRecordCreate(mockReq, 'grades', data);
      expect(result).toEqual({ success: false, error: 'Sync failed' });
    });
  });

});
