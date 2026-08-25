import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';

vi.mock('@/lib/api/financial', () => ({
  fetchSubscriptionBillingSummary: vi.fn(),
  fetchRecentSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchUpcomingDueInvoices: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));

import { useBillingDashboard } from '@/hooks/useBillingDashboard';

const summary = {
  totalInvoices: 750,
  paidInvoices: 500,
  pendingInvoices: 200,
  overdueInvoices: 50,
  amountsByCurrency: [
    {
      currency: 'KES',
      totalRevenue: '9007199.91',
      thisMonthRevenue: '100.10',
      pendingAmount: '25.05',
    },
  ],
};

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return React.createElement(QueryClientProvider, { client }, children);
};

describe('useBillingDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(financialApi.fetchSubscriptionBillingSummary).mockResolvedValue(summary);
    vi.mocked(financialApi.fetchRecentSubscriptionInvoices).mockResolvedValue([]);
    vi.mocked(financialApi.fetchUpcomingDueInvoices).mockResolvedValue([]);
  });

  it('uses the authoritative database aggregate, including totals above old list caps', async () => {
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });

    await waitFor(() => expect(result.current.stats).toEqual(summary));
    expect(financialApi.fetchSubscriptionBillingSummary).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
  });

  it('surfaces a summary outage instead of certifying partial browser totals', async () => {
    vi.mocked(financialApi.fetchSubscriptionBillingSummary).mockRejectedValueOnce(
      new Error('aggregate unavailable'),
    );
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });

    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect((result.current.error as Error).message).toBe('aggregate unavailable');
    expect(result.current.stats).toBeUndefined();
  });

  it('passes only each advertised limit/window to the tenant-scoped list reads', async () => {
    renderHook(() => useBillingDashboard(), { wrapper });

    await waitFor(() =>
      expect(financialApi.fetchRecentSubscriptionInvoices).toHaveBeenCalledWith(10),
    );
    expect(financialApi.fetchUpcomingDueInvoices).toHaveBeenCalledWith(7);
  });

  it('combines recent/upcoming failures into its retryable error state', async () => {
    vi.mocked(financialApi.fetchRecentSubscriptionInvoices).mockRejectedValueOnce(
      new Error('recent unavailable'),
    );
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });

    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect((result.current.error as Error).message).toBe('recent unavailable');
  });
});
