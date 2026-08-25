/**
 * Tests for lib/api/stores.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import {
  fetchStoresStats,
  fetchStoreItems,
  fetchAllStoreItemsForReport,
  fetchStoreItem,
  updateStoreItemQuantity,
  fetchStoreTransactions,
  createStoreTransaction,
  adjustStock,
  fetchStoreRequisitions,
  processRequisition,
} from '@/lib/api/stores';

describe('api/stores', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
  });

  // ---- Stats ----

  it('fetchStoresStats calls GET /assets/stores/stats', async () => {
    mockGet.mockResolvedValue({ data: { totalItems: 200, lowStock: 10, outOfStock: 3, pendingRequests: 5 } });
    const result = await fetchStoresStats();
    expect(mockGet).toHaveBeenCalledWith('/assets/stores/stats');
    expect(result.totalItems).toBe(200);
    expect(result.lowStock).toBe(10);
  });

  // ---- Store Items ----

  it('fetchStoreItems calls GET /assets/stores/items with search and limit params', async () => {
    const items = [{ id: 'i1', name: 'Chalk', current_quantity: 100 }];
    mockGet.mockResolvedValue({ data: { items, meta: { page: 2, limit: 30, total: 31, hasMore: false } } });
    const result = await fetchStoreItems(undefined, 'chalk', 30, 2);
    expect(mockGet).toHaveBeenCalledWith('/assets/stores/items', {
      params: { search: 'chalk', limit: '30', page: '2' },
    });
    expect(result.items[0].name).toBe('Chalk');
    expect(result.meta.total).toBe(31);
  });

  it('fetchStoreItems uses default limit 50', async () => {
    mockGet.mockResolvedValue({ data: { items: [], meta: { page: 1, limit: 50, total: 0, hasMore: false } } });
    await fetchStoreItems();
    expect(mockGet).toHaveBeenCalledWith('/assets/stores/items', {
      params: { search: undefined, limit: '50', page: '1' },
    });
  });

  it('exhausts bounded pages so item 101 is included in inventory exports', async () => {
    const first = Array.from({ length: 100 }, (_, index) => ({ id: `i${index + 1}` }));
    mockGet
      .mockResolvedValueOnce({ data: { items: first, meta: { page: 1, limit: 100, total: 101, hasMore: true } } })
      .mockResolvedValueOnce({ data: { items: [{ id: 'i101' }], meta: { page: 2, limit: 100, total: 101, hasMore: false } } });

    const result = await fetchAllStoreItemsForReport('t1');

    expect(result).toHaveLength(101);
    expect(result.at(-1)).toEqual({ id: 'i101' });
    expect(mockGet).toHaveBeenLastCalledWith('/assets/stores/items', {
      params: { search: undefined, limit: '100', page: '2' },
    });
  });

  it('fetchStoreItem calls GET /assets/stores/items/:id', async () => {
    const item = { id: 'i1', name: 'Marker', current_quantity: 50 };
    mockGet.mockResolvedValue({ data: item });
    const result = await fetchStoreItem('i1');
    expect(mockGet).toHaveBeenCalledWith('/assets/stores/items/i1');
    expect(result.name).toBe('Marker');
  });

  it('updateStoreItemQuantity calls PATCH /assets/stores/items/:id with current_quantity', async () => {
    const item = { id: 'i1', current_quantity: 75 };
    mockPatch.mockResolvedValue({ data: item });
    const result = await updateStoreItemQuantity('i1', 75);
    expect(mockPatch).toHaveBeenCalledWith('/assets/stores/items/i1', { current_quantity: 75 });
    expect(result.current_quantity).toBe(75);
  });

  // ---- Transactions ----

  it('fetchStoreTransactions calls GET /assets/stores/transactions with limit', async () => {
    const txns = [{ id: 'tx1', type: 'stock_in', quantity: 20 }];
    mockGet.mockResolvedValue({ data: txns });
    const result = await fetchStoreTransactions(undefined, 10);
    expect(mockGet).toHaveBeenCalledWith('/assets/stores/transactions', {
      params: { limit: '10' },
    });
    expect(result[0].type).toBe('stock_in');
  });

  it('store reads propagate failures to React Query', async () => {
    mockGet.mockRejectedValue(new Error('stores unavailable'));
    await expect(fetchStoresStats()).rejects.toThrow('stores unavailable');
    await expect(fetchStoreItems()).rejects.toThrow('stores unavailable');
    await expect(fetchStoreTransactions()).rejects.toThrow('stores unavailable');
    await expect(fetchStoreRequisitions()).rejects.toThrow('stores unavailable');
  });

  it('createStoreTransaction calls POST /assets/stores/transactions', async () => {
    const txn = { id: 'tx1', item_id: 'i1', type: 'stock_in', quantity: 50 };
    mockPost.mockResolvedValue({ data: txn });
    const result = await createStoreTransaction('t1', {
      item_id: 'i1',
      type: 'stock_in',
      quantity: 50,
      reason: 'Restocking',
    });
    expect(mockPost).toHaveBeenCalledWith('/assets/stores/transactions', expect.objectContaining({ item_id: 'i1', type: 'stock_in' }));
    expect(result.id).toBe('tx1');
  });

  // ---- adjustStock ----

  it('adjustStock records a stock_in movement then re-fetches the authoritative item (no client PATCH)', async () => {
    const txn = { id: 'tx1', type: 'stock_in', quantity: 20 };
    // Backend applied the movement atomically; re-fetch returns post-movement on-hand.
    const item = { id: 'i1', current_quantity: 120 };
    mockPost.mockResolvedValue({ data: txn });
    mockGet.mockResolvedValue({ data: item });

    const result = await adjustStock('t1', 'i1', 20, 'in', 'Restocking');
    expect(mockPost).toHaveBeenCalledWith('/assets/stores/transactions', expect.objectContaining({ type: 'stock_in', quantity: 20 }));
    // On-hand comes from the backend re-fetch, never from a client-computed absolute PATCH.
    expect(mockGet).toHaveBeenCalledWith('/assets/stores/items/i1');
    expect(mockPatch).not.toHaveBeenCalled();
    expect(result.current_quantity).toBe(120);
  });

  it('adjustStock records a stock_out movement and returns the backend re-fetched on-hand', async () => {
    const txn = { id: 'tx2', type: 'stock_out', quantity: 30 };
    const item = { id: 'i1', current_quantity: 20 };
    mockPost.mockResolvedValue({ data: txn });
    mockGet.mockResolvedValue({ data: item });

    const result = await adjustStock('t1', 'i1', 30, 'out', 'Used');
    expect(mockPost).toHaveBeenCalledWith('/assets/stores/transactions', expect.objectContaining({ type: 'stock_out', quantity: 30 }));
    expect(mockGet).toHaveBeenCalledWith('/assets/stores/items/i1');
    expect(mockPatch).not.toHaveBeenCalled();
    expect(result.current_quantity).toBe(20);
  });

  // ---- Requisitions ----

  it('fetchStoreRequisitions calls GET /assets/stores/requisitions with optional status', async () => {
    const reqs = [{ id: 'req1', item_name: 'Pen', status: 'pending' }];
    mockGet.mockResolvedValue({ data: reqs });
    const result = await fetchStoreRequisitions(undefined, 'pending');
    expect(mockGet).toHaveBeenCalledWith('/assets/stores/requisitions', { params: { status: 'pending' } });
    expect(result[0].status).toBe('pending');
  });

  it('fetchStoreRequisitions calls without status param when not provided', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchStoreRequisitions();
    expect(mockGet).toHaveBeenCalledWith('/assets/stores/requisitions', { params: undefined });
  });

  it('processRequisition calls PATCH /assets/stores/requisitions/:id with status', async () => {
    const req = { id: 'req1', status: 'approved' };
    mockPatch.mockResolvedValue({ data: req });
    const result = await processRequisition('req1', 'approved');
    expect(mockPatch).toHaveBeenCalledWith('/assets/stores/requisitions/req1', { status: 'approved' });
    expect(result.status).toBe('approved');
  });
});
