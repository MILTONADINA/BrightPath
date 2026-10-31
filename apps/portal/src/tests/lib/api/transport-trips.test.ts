import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import { createTransportTrip, fetchTodayTrips } from '@/lib/api/transport/vehicles';

const get = vi.mocked(backendApi.get);
const post = vi.mocked(backendApi.post);
const rows = (n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => ({ id: `t${from + i}` }));

describe('fetchTodayTrips', () => {
  beforeEach(() => get.mockReset());

  it('walks numbered pages of 100 until a short page', async () => {
    get
      .mockResolvedValueOnce({ data: rows(100) })
      .mockResolvedValueOnce({ data: rows(5, 100) });
    const all = await fetchTodayTrips();
    expect(all).toHaveLength(105);
    expect(get.mock.calls.map(([, config]) => config?.params)).toEqual([
      { limit: '100', page: '1' },
      { limit: '100', page: '2' },
    ]);
  });

  it('fails loudly after 1000 full pages instead of looping forever', async () => {
    get.mockResolvedValue({ data: rows(100) });
    await expect(fetchTodayTrips()).rejects.toThrow(
      'Today trips exceeded the page bound',
    );
    expect(get).toHaveBeenCalledTimes(1000);
  });

  it('serves a day that ends exactly on the 1000th page', async () => {
    get.mockImplementation(async (_url, config) => ({
      data:
        Number((config?.params as { page?: string } | undefined)?.page) < 1000
          ? rows(100)
          : rows(3),
    }));
    const all = await fetchTodayTrips();
    expect(all).toHaveLength(999 * 100 + 3);
    expect(get).toHaveBeenCalledTimes(1000);
  });
});

describe('createTransportTrip', () => {
  beforeEach(() => {
    post.mockReset();
    post.mockResolvedValue({ data: { id: 't1' } });
  });

  const base = {
    intent_id: '3f0c1c1e-6a52-4a53-9a1e-5d3a7b7c1e11',
    vehicle_id: 'v1',
    trip_date: '2026-07-14',
    status: 'scheduled' as const,
  };

  it('omits an unselected route and driver instead of sending ""', async () => {
    await createTransportTrip('t', { ...base, route_id: '', driver_id: '' });
    const body = post.mock.calls[0][1] as Record<string, unknown>;
    expect(body).not.toHaveProperty('route_id');
    expect(body).not.toHaveProperty('driver_id');
  });

  it('keeps a selected route and driver', async () => {
    await createTransportTrip('t', { ...base, route_id: 'r1', driver_id: 'd1' });
    expect(post.mock.calls[0][1]).toMatchObject({ route_id: 'r1', driver_id: 'd1' });
  });
});
