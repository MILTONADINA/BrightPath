/**
 * Consumer paging for GET /lms/materials/detailed and GET /academic/materials.
 * The backend serves keyset pages { data, meta:{hasMore,nextCursor} } (max 100);
 * the consumers must walk every page and must never return a partial list.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: mockGet } }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), log: vi.fn(), warn: vi.fn() },
}));

import { fetchAllMaterialRows } from '@/lib/api/lms/material-pages';
import { fetchCourseMaterialsWithDetails } from '@/lib/api/lms/extended';

const page = (ids: string[], hasMore: boolean, nextCursor: string | null) => ({
  data: { data: ids.map((id) => ({ id, material_type: 'document' })), meta: { total: 3, limit: 100, hasMore, nextCursor } },
});

describe('material pages (INV-TRUTH-004)', () => {
  beforeEach(() => mockGet.mockReset());

  it('walks every page via meta.nextCursor and returns the complete list', async () => {
    mockGet
      .mockResolvedValueOnce(page(['a', 'b'], true, 'c1'))
      .mockResolvedValueOnce(page(['c'], false, null));
    const rows = await fetchAllMaterialRows<{ id: string }>('/academic/materials', { classId: 'k' }, 'Class materials');
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/academic/materials', { params: { classId: 'k', limit: 100 } });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/academic/materials', { params: { classId: 'k', limit: 100, after: 'c1' } });
  });

  it('fails loudly instead of returning a partial list when the cursor does not advance', async () => {
    mockGet.mockResolvedValue(page(['a'], true, 'same'));
    await expect(fetchAllMaterialRows('/lms/materials/detailed', {}, 'Course materials')).rejects.toThrow(/cursor/);
  });

  it('the staff list (fetchCourseMaterialsWithDetails) returns every page, not just the first', async () => {
    mockGet
      .mockResolvedValueOnce(page(['a'], true, 'c1'))
      .mockResolvedValueOnce(page(['b'], false, null));
    const rows = await fetchCourseMaterialsWithDetails('t1');
    expect(rows.map((r) => r.id)).toEqual(['a', 'b']);
    expect(rows[0].category).toBe('document');
  });
});
