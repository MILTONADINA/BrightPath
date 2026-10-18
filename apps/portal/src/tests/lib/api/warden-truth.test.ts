/**
 * INV-TRUTH-001 regression guard for the warden (hostel) read path.
 *
 * Every one of these four reads used to funnel through a `safeGet` that turned
 * ANY transport/server failure into a zeroed stats object or an empty list.
 * The warden dashboard then rendered "0 hostels / 0 capacity / 0% occupancy /
 * 0 pending requests" for a boarding house holding 300 boarders, with no
 * affordance that anything had gone wrong.
 *
 * An outage is not an empty hostel. Each read must reject; the dashboard reads
 * all four query errors and renders an ErrorState.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  fetchWardenStats,
  fetchBoardingHouses,
  fetchHostelAttendance,
  fetchPendingAllocations,
} from '@/lib/api/warden';

const mockGet = vi.mocked(backendApi.get);
const TENANT = '22222222-2222-2222-2222-222222222222';

describe('warden reads — INV-TRUTH-001', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetchWardenStats propagates an outage instead of reporting four zeroes', async () => {
    const outage = new Error('boarding service unavailable');
    mockGet.mockRejectedValue(outage);

    await expect(fetchWardenStats(TENANT)).rejects.toBe(outage);
  });

  it('fetchBoardingHouses propagates an outage instead of "no hostels configured"', async () => {
    const outage = new Error('boarding service unavailable');
    mockGet.mockRejectedValue(outage);

    await expect(fetchBoardingHouses(TENANT)).rejects.toBe(outage);
  });

  it('fetchHostelAttendance propagates an outage instead of "no attendance marked"', async () => {
    const outage = new Error('boarding service unavailable');
    mockGet.mockRejectedValue(outage);

    await expect(fetchHostelAttendance(TENANT)).rejects.toBe(outage);
  });

  it('fetchPendingAllocations propagates an outage instead of "no pending requests"', async () => {
    const outage = new Error('boarding service unavailable');
    mockGet.mockRejectedValue(outage);

    await expect(fetchPendingAllocations(TENANT)).rejects.toBe(outage);
  });

  it('still returns a genuinely empty result untouched', async () => {
    mockGet.mockResolvedValue({ data: [] } as never);
    await expect(fetchBoardingHouses(TENANT)).resolves.toEqual([]);

    mockGet.mockResolvedValue({ data: null } as never);
    await expect(fetchHostelAttendance(TENANT)).resolves.toEqual([]);

    mockGet.mockResolvedValue({
      data: { hostels: 0, capacity: 0, occupancy: 0, pendingRequests: 0 },
    } as never);
    await expect(fetchWardenStats(TENANT)).resolves.toEqual({
      hostels: 0,
      capacity: 0,
      occupancy: 0,
      pendingRequests: 0,
    });
  });
});
