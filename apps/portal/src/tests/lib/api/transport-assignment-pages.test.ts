import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import { fetchAllTransportAssignmentRows } from '@/lib/api/transport-assignment-pages';

const get = vi.mocked(backendApi.get);
const rows = (n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => ({ id: `a${from + i}` }));
const page = (data: unknown[], n: number, hasMore: boolean) => ({
  data,
  meta: { hasMore, page: n, limit: 100 },
});

describe('fetchAllTransportAssignmentRows', () => {
  beforeEach(() => get.mockReset());

  it('walks every numbered page while the server says hasMore, sending the filters', async () => {
    get
      .mockResolvedValueOnce(page(rows(100), 1, true))
      .mockResolvedValueOnce(page(rows(100, 100), 2, true))
      .mockResolvedValueOnce(page(rows(5, 200), 3, false));

    const all = await fetchAllTransportAssignmentRows<{ id: string }>({
      routeId: 'route-1',
    });

    expect(all).toHaveLength(205);
    expect(all.map((row) => row.id).slice(-1)).toEqual(['a204']);
    expect(get.mock.calls.map(([url, config]) => [url, config?.params])).toEqual([
      ['/transport/assignments', { routeId: 'route-1', page: 1, limit: 100 }],
      ['/transport/assignments', { routeId: 'route-1', page: 2, limit: 100 }],
      ['/transport/assignments', { routeId: 'route-1', page: 3, limit: 100 }],
    ]);
  });

  it('refuses a page that claims more rows but is empty, rather than looping', async () => {
    get.mockResolvedValueOnce(page(rows(100), 1, true));
    get.mockResolvedValueOnce(page([], 2, true));
    await expect(fetchAllTransportAssignmentRows()).rejects.toThrow(
      'claimed more rows but returned an empty page',
    );
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('refuses a page whose metadata is missing instead of truncating silently', async () => {
    get.mockResolvedValueOnce({ data: rows(100) });
    await expect(fetchAllTransportAssignmentRows()).rejects.toThrow(
      'omitted authoritative page metadata',
    );
  });
});
