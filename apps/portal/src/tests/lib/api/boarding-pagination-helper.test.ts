import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import { fetchAllBoardingRows } from '@/lib/api/boarding-pagination-helper';

const get = vi.mocked(backendApi.get);

describe('boarding cursor consumers', () => {
  beforeEach(() => vi.clearAllMocks());

  it('drains every non-empty page using the authoritative continuation', async () => {
    get
      .mockResolvedValueOnce({
        data: [{ id: 'first-page-W011' }],
        meta: { hasMore: true, nextCursor: 'cursor-W011-2' },
      } as never)
      .mockResolvedValueOnce({
        data: [{ id: 'second-page-W011' }],
        meta: { hasMore: false, nextCursor: null },
      } as never);

    const rows = await fetchAllBoardingRows<{ id: string }>(
      '/boarding/allocations',
      { status: 'occupied' },
    );

    expect(rows.length).toBeGreaterThan(0);
    expect(rows.map((row) => row.id)).toEqual([
      'first-page-W011',
      'second-page-W011',
    ]);
    expect(get).toHaveBeenNthCalledWith(2, '/boarding/allocations', {
      params: { status: 'occupied', after: 'cursor-W011-2' },
    });
  });

  it('preserves a legitimate single-page response and its original query', async () => {
    get.mockResolvedValueOnce({
      data: [{ id: 'only-page-W011' }],
      meta: { hasMore: false, nextCursor: null },
    } as never);

    await expect(
      fetchAllBoardingRows<{ id: string }>('/boarding/rooms'),
    ).resolves.toEqual([{ id: 'only-page-W011' }]);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('/boarding/rooms');
  });
});
