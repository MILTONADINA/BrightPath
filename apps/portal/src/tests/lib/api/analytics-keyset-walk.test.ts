import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: mockGet } }));

import { fetchKeysetRows } from '@/lib/api/analytics-keyset-walk';

const page = (ids: string[], next: string | null) => ({
  data: {
    data: ids.map((id) => ({ id })),
    meta: { limit: 100, hasMore: next !== null, nextCursor: next, mode: 'LIVE_KEYSET' },
  },
});

describe('fetchKeysetRows', () => {
  beforeEach(() => vi.clearAllMocks());

  it('follows nextCursor across pages and keeps caller filters', async () => {
    mockGet
      .mockResolvedValueOnce(page(['a', 'b'], 'c1'))
      .mockResolvedValueOnce(page(['c'], null));
    const rows = await fetchKeysetRows<{ id: string }>('/x', { status: 'new' });
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/x', { params: { status: 'new', limit: 100 } });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/x', {
      params: { status: 'new', limit: 100, after: 'c1' },
    });
  });

  it('stops after 10 pages even if the server keeps offering a cursor', async () => {
    mockGet.mockImplementation(async () => page(['a'], 'again'));
    await fetchKeysetRows('/x');
    expect(mockGet).toHaveBeenCalledTimes(10);
  });

  it('de-duplicates ids and passes a legacy bare array through', async () => {
    mockGet.mockResolvedValueOnce(page(['a', 'a'], null));
    expect(await fetchKeysetRows('/x')).toHaveLength(1);
    mockGet.mockResolvedValueOnce({ data: [{ id: 'z' }] });
    expect(await fetchKeysetRows('/x')).toEqual([{ id: 'z' }]);
  });

  it('propagates request failures', async () => {
    const err = new Error('down');
    mockGet.mockRejectedValueOnce(err);
    await expect(fetchKeysetRows('/x')).rejects.toBe(err);
  });
});
