/**
 * Tests for lib/api/assets.ts
 *
 * Note: assets.ts imports from '@/lib/api/backendApi'
 */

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
  fetchAssetCategories,
  createAssetCategory,
  fetchAssets,
  fetchAssetById,
  createAsset,
  updateAsset,
  deleteAsset,
  assignAsset,
  unassignAsset,
  getAssetStats,
} from '@/lib/api/assets';

describe('api/assets', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
    mockDelete.mockResolvedValue({});
  });

  // ---- Categories ----

  it('fetchAssetCategories calls GET /assets/categories', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'cat1', category_name: 'Electronics' }] });
    const result = await fetchAssetCategories();
    expect(mockGet).toHaveBeenCalledWith('/assets/categories');
    expect(result).toHaveLength(1);
    expect(result[0].category_name).toBe('Electronics');
  });

  it('createAssetCategory calls POST /assets/categories', async () => {
    mockPost.mockResolvedValue({ data: { id: 'cat1', category_name: 'Furniture' } });
    const result = await createAssetCategory({ category_name: 'Furniture' });
    expect(mockPost).toHaveBeenCalledWith('/assets/categories', expect.objectContaining({ category_name: 'Furniture' }));
    expect(result.category_name).toBe('Furniture');
  });

  // ---- Assets ----

  it('fetchAssets calls GET /assets with filters', async () => {
    // F-043: backendApi interceptor unwraps the envelope → bare data array.
    mockGet.mockResolvedValue({ data: [{ id: 'ast1' }] });
    const result = await fetchAssets({
      category_id: 'cat-1',
      status: 'available',
      page: 2,
      limit: 10,
    });
    expect(mockGet).toHaveBeenCalledWith('/assets', {
      params: {
        category_id: 'cat-1',
        status: 'available',
        page: 2,
        limit: 10,
      },
    });
    expect(result.data).toHaveLength(1);
    expect(result.total).toBe(1);
  });

  it('fetchAssets works without filters', async () => {
    mockGet.mockResolvedValue({ data: [] });
    const result = await fetchAssets();
    expect(mockGet).toHaveBeenCalledWith('/assets', { params: undefined });
    expect(result.data).toHaveLength(0);
  });

  it('fetchAssetById calls GET /assets/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'ast1', asset_name: 'Laptop', status: 'available' } });
    const result = await fetchAssetById('ast1');
    expect(mockGet).toHaveBeenCalledWith('/assets/ast1');
    expect(result.asset_name).toBe('Laptop');
  });

  it('createAsset calls POST /assets', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ast1', asset_name: 'Projector', condition: 'excellent' } });
    const result = await createAsset({ asset_name: 'Projector', condition: 'excellent' });
    expect(mockPost).toHaveBeenCalledWith('/assets', expect.objectContaining({ asset_name: 'Projector' }));
    expect(result.id).toBe('ast1');
  });

  it('updateAsset calls PATCH /assets/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'ast1', status: 'maintenance' } });
    const result = await updateAsset('ast1', { status: 'maintenance' });
    expect(mockPatch).toHaveBeenCalledWith('/assets/ast1', { status: 'maintenance' });
    expect(result.status).toBe('maintenance');
  });

  it('deleteAsset calls DELETE /assets/:id', async () => {
    await deleteAsset('ast1');
    expect(mockDelete).toHaveBeenCalledWith('/assets/ast1');
  });

  it('assignAsset calls POST /assets/:id/assign', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ast1', assigned_to: 'user1', status: 'assigned' } });
    const result = await assignAsset('ast1', 'user1', 'For remote work');
    expect(mockPost).toHaveBeenCalledWith('/assets/ast1/assign', { assignedTo: 'user1', notes: 'For remote work' });
    expect(result.assigned_to).toBe('user1');
  });

  it('assignAsset works without notes', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ast1', assigned_to: 'user2' } });
    await assignAsset('ast1', 'user2');
    expect(mockPost).toHaveBeenCalledWith('/assets/ast1/assign', { assignedTo: 'user2', notes: undefined });
  });

  it('unassignAsset calls POST /assets/:id/unassign', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ast1', status: 'available', assigned_to: undefined } });
    const result = await unassignAsset('ast1');
    expect(mockPost).toHaveBeenCalledWith('/assets/ast1/unassign');
    expect(result.status).toBe('available');
  });

  // ---- Stats ----

  it('getAssetStats calls GET /assets/stats/overview', async () => {
    mockGet.mockResolvedValue({
      data: { total: 100, available: 60, assigned: 30, maintenance: 8, retired: 2 },
    });
    const result = await getAssetStats();
    expect(mockGet).toHaveBeenCalledWith('/assets/stats/overview');
    expect(result.total).toBe(100);
    expect(result.available).toBe(60);
    expect(result.maintenance).toBe(8);
  });
});
