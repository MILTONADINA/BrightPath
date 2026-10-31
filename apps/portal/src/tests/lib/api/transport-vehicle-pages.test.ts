import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import { fetchAllTransportVehicleRows } from '@/lib/api/transport-vehicle-pages';

const get = vi.mocked(backendApi.get);
const rows = (n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => ({ id: `v${from + i}` }));

describe('fetchAllTransportVehicleRows', () => {
  beforeEach(() => get.mockReset());

  it('walks numbered pages of 100 until a short page and keeps the filters', async () => {
    get
      .mockResolvedValueOnce({ data: rows(100) })
      .mockResolvedValueOnce({ data: rows(100, 100) })
      .mockResolvedValueOnce({ data: rows(7, 200) });

    const all = await fetchAllTransportVehicleRows<{ id: string }>({ status: 'active' });

    expect(all).toHaveLength(207);
    expect(all[206]).toEqual({ id: 'v206' });
    expect(get).toHaveBeenCalledTimes(3);
    expect(get.mock.calls.map(([, config]) => config?.params)).toEqual([
      { status: 'active', page: '1', limit: '100' },
      { status: 'active', page: '2', limit: '100' },
      { status: 'active', page: '3', limit: '100' },
    ]);
  });

  it('stops at once on an empty first page', async () => {
    get.mockResolvedValueOnce({ data: [] });
    expect(await fetchAllTransportVehicleRows()).toEqual([]);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('fails loudly after 1000 full pages instead of looping forever', async () => {
    get.mockResolvedValue({ data: rows(100) });
    await expect(fetchAllTransportVehicleRows()).rejects.toThrow(
      'Vehicles exceeded the page bound',
    );
    expect(get).toHaveBeenCalledTimes(1000);
  });

  it('serves a fleet that ends exactly on the 1000th page', async () => {
    get.mockImplementation(async (_url, config) => ({
      data:
        Number((config?.params as { page?: string } | undefined)?.page) < 1000
          ? rows(100)
          : rows(3),
    }));
    const all = await fetchAllTransportVehicleRows();
    expect(all).toHaveLength(999 * 100 + 3);
    expect(get).toHaveBeenCalledTimes(1000);
  });
});
