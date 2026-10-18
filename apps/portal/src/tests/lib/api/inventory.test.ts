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
  fetchInventoryItems,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
} from '@/lib/api/inventory';

describe('api/inventory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({
      data: { data: [], meta: { page: 1, limit: 50, total: 0, hasMore: false } },
    });
    mockPost.mockResolvedValue({ data: { id: 'item1' } });
    mockPatch.mockResolvedValue({ data: { id: 'item1' } });
    mockDelete.mockResolvedValue({ data: undefined });
  });

  describe('fetchInventoryItems', () => {
    it('calls GET /assets/inventory', async () => {
      await fetchInventoryItems({ page: 2, limit: 100, search: ' projector ' });
      expect(mockGet).toHaveBeenCalledWith('/assets/inventory', {
        params: { page: 2, limit: 100, search: 'projector' },
      });
    });

    it('rejects missing completeness metadata instead of treating it as empty', async () => {
      mockGet.mockResolvedValue({ data: null });
      await expect(fetchInventoryItems()).rejects.toThrow(
        'Inventory page contract is unavailable',
      );
    });

    it('preserves the page metadata that makes older stock reachable', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'item1', item_name: 'Printer' }],
          meta: { page: 1, limit: 50, total: 51, hasMore: true },
        },
      });
      const result = await fetchInventoryItems();
      expect(result.data[0].item_name).toBe('Printer');
      expect(result.meta).toEqual({ page: 1, limit: 50, total: 51, hasMore: true });
    });

    // INV-TRUTH-001: the now-wired inventory endpoint must fail loud so its
    // routed consumer cannot mistake an outage for an empty stock list.
    it('propagates a backend rejection', async () => {
      const outage = new Error('inventory unavailable');
      mockGet.mockRejectedValue(outage);
      await expect(fetchInventoryItems()).rejects.toBe(outage);
    });
  });

  describe('createInventoryItem', () => {
    it('calls POST /assets/inventory with item data', async () => {
      const item = { item_name: 'Projector', quantity: 5 };
      await createInventoryItem(item);
      expect(mockPost).toHaveBeenCalledWith('/assets/inventory', item);
    });

    it('returns created item', async () => {
      mockPost.mockResolvedValue({ data: { id: 'item2', item_name: 'Projector', quantity: 5 } });
      const result = await createInventoryItem({ item_name: 'Projector', quantity: 5 });
      expect(result.id).toBe('item2');
    });
  });

  describe('updateInventoryItem', () => {
    it('calls PATCH /assets/inventory/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'item1', quantity: 10 } });
      await updateInventoryItem('item1', { quantity: 10 });
      expect(mockPatch).toHaveBeenCalledWith('/assets/inventory/item1', { quantity: 10 });
    });

    it('returns updated item', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'item1', quantity: 10 } });
      const result = await updateInventoryItem('item1', { quantity: 10 });
      expect(result.quantity).toBe(10);
    });
  });

  describe('deleteInventoryItem', () => {
    it('calls DELETE /assets/inventory/:id', async () => {
      await deleteInventoryItem('item1');
      expect(mockDelete).toHaveBeenCalledWith('/assets/inventory/item1');
    });
  });
});
