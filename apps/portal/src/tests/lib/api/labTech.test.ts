import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchLabStats,
  fetchLabEquipment,
  fetchEquipmentById,
  createEquipment,
  updateEquipmentStatus,
  updateEquipment,
  fetchLabMaintenance,
  fetchMaintenanceByEquipment,
  createLabMaintenance,
  completeLabMaintenance,
  fetchLabChemicals,
  fetchLowStockChemicals,
  createChemical,
  updateChemical,
} from '@/lib/api/labTech';

describe('api/labTech', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'eq1' } });
    mockPatch.mockResolvedValue({ data: { id: 'eq1' } });
  });

  describe('fetchLabStats', () => {
    it('calls GET /lab/stats', async () => {
      mockGet.mockResolvedValue({ data: { totalEquipment: 10, operational: 8, pendingMaintenance: 1, lowStock: 2 } });
      const result = await fetchLabStats();
      expect(mockGet).toHaveBeenCalledWith('/lab/stats');
      expect(result.totalEquipment).toBe(10);
    });
  });

  describe('fetchLabEquipment', () => {
    it('calls GET /lab/equipment with default limit', async () => {
      await fetchLabEquipment();
      expect(mockGet).toHaveBeenCalledWith('/lab/equipment', {
        params: { search: undefined, page: 1, limit: 50 },
      });
    });

    it('passes search term', async () => {
      await fetchLabEquipment('microscope', 10);
      expect(mockGet).toHaveBeenCalledWith('/lab/equipment', {
        params: { search: 'microscope', page: 1, limit: 10 },
      });
    });
  });

  describe('fetchEquipmentById', () => {
    it('calls GET /lab/equipment/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'eq1', name: 'Microscope' } });
      const result = await fetchEquipmentById('eq1');
      expect(mockGet).toHaveBeenCalledWith('/lab/equipment/eq1');
      expect(result.name).toBe('Microscope');
    });
  });

  describe('createEquipment', () => {
    it('calls POST /lab/equipment', async () => {
      const input = { name: 'Centrifuge', status: 'operational' as const };
      await createEquipment(input as Parameters<typeof createEquipment>[0]);
      expect(mockPost).toHaveBeenCalledWith('/lab/equipment', input);
    });
  });

  describe('updateEquipmentStatus', () => {
    it('calls PATCH /lab/equipment/:id/status', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'eq1', status: 'under_maintenance' } });
      await updateEquipmentStatus('eq1', 'under_maintenance');
      expect(mockPatch).toHaveBeenCalledWith('/lab/equipment/eq1/status', { status: 'under_maintenance' });
    });
  });

  describe('updateEquipment', () => {
    it('calls PATCH /lab/equipment/:id with updates', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'eq1', notes: 'Checked' } });
      await updateEquipment('eq1', { notes: 'Checked' });
      expect(mockPatch).toHaveBeenCalledWith('/lab/equipment/eq1', { notes: 'Checked' });
    });
  });

  describe('fetchLabMaintenance', () => {
    it('calls GET /lab/maintenance with default limit', async () => {
      await fetchLabMaintenance();
      expect(mockGet).toHaveBeenCalledWith('/lab/maintenance', {
        params: { status: 'pending', page: 1, limit: 20 },
      });
    });

    it('requests pending maintenance explicitly and exhausts every page', async () => {
      const first = Array.from({ length: 20 }, (_, index) => ({
        id: `maintenance-first-${index}`,
      }));
      mockGet
        .mockResolvedValueOnce({
          data: { data: first, meta: { hasMore: true } },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'maintenance-page-two-tag' }],
            meta: { hasMore: false },
          },
        });

      const result = await fetchLabMaintenance(20);

      expect(result).toHaveLength(21);
      expect(result[20].id).toBe('maintenance-page-two-tag');
      expect(mockGet.mock.calls[1][1]).toEqual({
        params: { status: 'pending', page: 2, limit: 20 },
      });
    });

    it('preserves complete per-equipment maintenance history', async () => {
      await fetchMaintenanceByEquipment('equipment-tag');
      expect(mockGet).toHaveBeenCalledWith('/lab/maintenance', {
        params: { equipmentId: 'equipment-tag', page: 1, limit: 100 },
      });
    });
  });

  describe('createLabMaintenance', () => {
    it('calls POST /lab/maintenance with snake_case fields', async () => {
      const input = {
        equipmentId: 'eq1',
        type: 'routine',
        scheduledDate: '2026-05-01',
        cost: '99999999.99',
      };
      await createLabMaintenance(input);
      expect(mockPost).toHaveBeenCalledWith('/lab/maintenance', {
        equipment_id: 'eq1',
        type: 'routine',
        description: undefined,
        scheduled_date: '2026-05-01',
        cost: '99999999.99',
      });
    });

    it('rejects numeric maintenance money before posting', async () => {
      await expect(
        createLabMaintenance({
          equipmentId: 'eq1',
          type: 'routine',
          scheduledDate: '2026-05-01',
          cost: 12.5 as unknown as string,
        }),
      ).rejects.toThrow(/Invalid exact lab maintenance cost/);
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('normalizes and preserves exact cost strings on the response', async () => {
      mockPost.mockResolvedValue({
        data: { id: 'mnt1', cost: '99999999.99' },
      });

      const result = await createLabMaintenance({
        equipmentId: 'eq1',
        type: 'routine',
        scheduledDate: '2026-05-01',
        cost: '99999999.99',
      });

      expect(result.cost).toBe('99999999.99');
    });

    it('rejects numeric maintenance cost on the response boundary', async () => {
      mockPost.mockResolvedValue({ data: { id: 'mnt1', cost: 12.5 } });

      await expect(
        createLabMaintenance({
          equipmentId: 'eq1',
          type: 'routine',
          scheduledDate: '2026-05-01',
        }),
      ).rejects.toThrow(/Invalid exact lab maintenance cost/);
    });
  });

  describe('completeLabMaintenance', () => {
    it('calls POST /lab/maintenance/:id/complete', async () => {
      mockPost.mockResolvedValue({ data: { id: 'mnt1', status: 'completed' } });
      await completeLabMaintenance('mnt1');
      expect(mockPost).toHaveBeenCalledWith('/lab/maintenance/mnt1/complete');
    });
  });

  describe('fetchLabChemicals', () => {
    it('calls GET /lab/chemicals', async () => {
      await fetchLabChemicals();
      expect(mockGet).toHaveBeenCalledWith('/lab/chemicals', {
        params: { page: 1, limit: 100 },
      });
    });

    it('returns chemicals after row 100 by following continuation pages', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({
        id: `chemical-first-${index}`,
      }));
      mockGet
        .mockResolvedValueOnce({
          data: { data: first, meta: { hasMore: true } },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'chemical-page-two-tag' }],
            meta: { hasMore: false },
          },
        });

      const result = await fetchLabChemicals();

      expect(result).toHaveLength(101);
      expect(result[100].id).toBe('chemical-page-two-tag');
      expect(mockGet.mock.calls[1][1]).toEqual({
        params: { page: 2, limit: 100 },
      });
    });
  });

  describe('fetchLowStockChemicals', () => {
    it('calls GET /lab/chemicals with lowStock param', async () => {
      await fetchLowStockChemicals();
      expect(mockGet).toHaveBeenCalledWith('/lab/chemicals', {
        params: { lowStock: 'true', page: 1, limit: 100 },
      });
    });
  });

  describe('createChemical', () => {
    it('calls POST /lab/chemicals', async () => {
      const input = { name: 'Ethanol', quantity: 10, unit: 'L' };
      await createChemical(input as Parameters<typeof createChemical>[0]);
      expect(mockPost).toHaveBeenCalledWith('/lab/chemicals', input);
    });
  });

  describe('updateChemical', () => {
    it('calls PATCH /lab/chemicals/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'ch1', quantity: 5 } });
      await updateChemical('ch1', { quantity: 5 });
      expect(mockPatch).toHaveBeenCalledWith('/lab/chemicals/ch1', { quantity: 5 });
    });
  });
});
