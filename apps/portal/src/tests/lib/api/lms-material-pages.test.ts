import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: mockGet } }));

import {
  fetchAllMaterialPages,
  MATERIAL_MAX_PAGES,
} from '@/lib/api/lms/material-pages';
import { RowCeilingExceededError } from '@/lib/api/bounded-rows';

const rows = (n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => ({ id: `m${from + i}` }));

describe('fetchAllMaterialPages', () => {
  beforeEach(() => mockGet.mockReset());

  it('follows pages past the backend 100-row cap instead of truncating', async () => {
    mockGet
      .mockResolvedValueOnce({ data: rows(100) })
      .mockResolvedValueOnce({ data: rows(100, 100) })
      .mockResolvedValueOnce({ data: rows(7, 200) });

    const all = await fetchAllMaterialPages('/lms/materials/detailed', {
      classId: 'c1',
    });

    expect(all).toHaveLength(207);
    expect(mockGet).toHaveBeenCalledTimes(3);
    expect(mockGet).toHaveBeenNthCalledWith(3, '/lms/materials/detailed', {
      params: { classId: 'c1', page: 3, limit: 100 },
    });
  });

  it('stops after one short page', async () => {
    mockGet.mockResolvedValueOnce({ data: rows(3) });
    await expect(fetchAllMaterialPages('/academic/materials')).resolves.toHaveLength(3);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('fails loudly past the ceiling rather than reporting a truncated list', async () => {
    mockGet.mockResolvedValue({ data: rows(100) });
    await expect(fetchAllMaterialPages('/academic/materials')).rejects.toBeInstanceOf(
      RowCeilingExceededError,
    );
    expect(mockGet).toHaveBeenCalledTimes(MATERIAL_MAX_PAGES);
  });
});
