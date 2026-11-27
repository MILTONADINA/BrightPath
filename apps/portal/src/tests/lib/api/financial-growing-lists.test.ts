// INV-TRUTH-004 / INV-TRUTH-022: growing finance lists return a cursor envelope.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import {
  fetchAllSubscriptionInvoices,
  fetchFeeReminderLogs,
  fetchPaymentGateways,
} from '@/lib/api/financial';

const page = (data: unknown[], hasMore: boolean) => ({
  data: { data, meta: { total: data.length, limit: 100, hasMore, nextCursor: hasMore ? 'c' : null } },
});

describe('growing finance lists read the cursor envelope', () => {
  beforeEach(() => mockGet.mockReset());

  it('fetchPaymentGateways unwraps .data from the envelope', async () => {
    mockGet.mockResolvedValue(page([{ id: 'g1' }], false));
    expect(await fetchPaymentGateways()).toEqual([{ id: 'g1' }]);
  });

  it('fetchPaymentGateways fails closed when more pages exist', async () => {
    mockGet.mockResolvedValue(page([{ id: 'g1' }], true));
    await expect(fetchPaymentGateways()).rejects.toThrow(/partial/);
  });

  it('fetchAllSubscriptionInvoices unwraps and fails closed on hasMore', async () => {
    mockGet.mockResolvedValueOnce(page([{ id: 'i1' }], false));
    expect(await fetchAllSubscriptionInvoices()).toEqual([{ id: 'i1' }]);
    mockGet.mockResolvedValueOnce(page([{ id: 'i1' }], true));
    await expect(fetchAllSubscriptionInvoices()).rejects.toThrow(/exceeds one page/);
  });

  it('fetchFeeReminderLogs unwraps the recent window', async () => {
    mockGet.mockResolvedValue(page([{ id: 'l1' }], true));
    expect(await fetchFeeReminderLogs(undefined, 50)).toEqual([{ id: 'l1' }]);
  });
});
