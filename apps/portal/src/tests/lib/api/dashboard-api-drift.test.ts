/**
 * R5-03 / R5-04 / R5-05 regression — graceful degradation for the catering,
 * stores and warden dashboard data layers.
 *
 * Before the fix these GETs hit /boarding/catering/*, /assets/stores/* and
 * /boarding/warden|houses|attendance, which the backend did not expose. The
 * 404 threw out of the query: the Warden Dashboard escalated ANY read error to
 * a full-page ErrorState, and the catering/stores stat reads rejected. The read
 * catering/stores helpers still return their documented empty/zero fallback.
 * Warden reads deliberately propagate so its existing ErrorState distinguishes
 * an outage from a genuinely empty hostel (INV-TRUTH-001). Writes keep
 * surfacing their errors and are NOT covered here.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import { fetchCateringStats, fetchMealPlans, fetchKitchenInventory } from '@/lib/api/catering';
import { fetchStoresStats, fetchStoreItems, fetchStoreTransactions, fetchStoreRequisitions } from '@/lib/api/stores';
import { fetchWardenStats, fetchBoardingHouses, fetchPendingAllocations, fetchHostelAttendance } from '@/lib/api/warden';

const notFound = () => Promise.reject({ response: { status: 404 } });

beforeEach(() => {
  mockGet.mockReset();
});

describe('catering data layer degrades gracefully (R5-03)', () => {
  it('fetchCateringStats returns zeroed stats when the endpoint 404s', async () => {
    mockGet.mockImplementation(notFound);
    await expect(fetchCateringStats('t1')).resolves.toEqual({
      dailyMeals: 0,
      scheduledMeals: 0,
      lowStock: 0,
      pendingOrders: 0,
    });
  });

  it('list reads return [] when the endpoint 404s', async () => {
    mockGet.mockImplementation(notFound);
    await expect(fetchMealPlans('t1')).resolves.toEqual([]);
    await expect(fetchKitchenInventory('t1')).resolves.toEqual([]);
  });

  it('passes real data through on success', async () => {
    mockGet.mockResolvedValueOnce({ data: { dailyMeals: 5, scheduledMeals: 7, lowStock: 1, pendingOrders: 2 } });
    await expect(fetchCateringStats('t1')).resolves.toMatchObject({ dailyMeals: 5 });
  });
});

describe('stores data layer degrades gracefully (R5-04)', () => {
  it('fetchStoresStats returns zeroed stats when the endpoint 404s', async () => {
    mockGet.mockImplementation(notFound);
    await expect(fetchStoresStats('t1')).resolves.toEqual({
      totalItems: 0,
      lowStock: 0,
      outOfStock: 0,
      pendingRequests: 0,
    });
  });

  it('list reads return [] when the endpoint 404s', async () => {
    mockGet.mockImplementation(notFound);
    await expect(fetchStoreItems('t1')).resolves.toEqual([]);
    await expect(fetchStoreTransactions('t1')).resolves.toEqual([]);
    await expect(fetchStoreRequisitions('t1')).resolves.toEqual([]);
  });

  it('passes real items through on success', async () => {
    mockGet.mockResolvedValueOnce({ data: [{ id: 'i1' }] });
    await expect(fetchStoreItems('t1')).resolves.toEqual([{ id: 'i1' }]);
  });
});

describe('warden data layer reports unavailable reads honestly (R5-05)', () => {
  it('fetchWardenStats propagates a 404 instead of inventing zero stats', async () => {
    mockGet.mockImplementation(notFound);
    await expect(fetchWardenStats()).rejects.toMatchObject({
      response: { status: 404 },
    });
  });

  // R5-05 originally asserted that a failed list read degrades to []. That
  // assertion ENCODED THE DEFECT: the blanket catch it described swallowed every
  // failure, not just a 404, so a 500 or a dropped connection rendered as "this
  // warden has no boarding houses, no pending allocations and no attendance" —
  // a sign-off, during an outage (INV-TRUTH-001).
  //
  // Propagating is safe here because the consumer already has an error branch:
  // apps/portal/src/pages/support/warden/Dashboard.tsx:53 renders <ErrorState/>
  // when any of these four queries rejects. So the rejection reaches a real UI
  // state rather than crashing the page (INV-SEC-003 — the legitimate path is
  // preserved).
  it('list reads propagate 404s so the dashboard renders its ErrorState', async () => {
    mockGet.mockImplementation(notFound);
    await expect(fetchBoardingHouses()).rejects.toMatchObject({
      response: { status: 404 },
    });
    await expect(fetchPendingAllocations()).rejects.toMatchObject({
      response: { status: 404 },
    });
    await expect(fetchHostelAttendance()).rejects.toMatchObject({
      response: { status: 404 },
    });
  });

  it('passes real houses through on success', async () => {
    mockGet.mockResolvedValueOnce({ data: [{ id: 'h1', name: 'Eagle' }] });
    await expect(fetchBoardingHouses()).resolves.toEqual([{ id: 'h1', name: 'Eagle' }]);
  });
});
