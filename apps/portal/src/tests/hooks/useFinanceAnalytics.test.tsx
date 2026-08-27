import { describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const fetchMonthlyRevenueTrend = vi.fn();
const fetchPaymentAnalytics = vi.fn();
const fetchMRR = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  fetchMonthlyRevenueTrend: (...args: unknown[]) => fetchMonthlyRevenueTrend(...args),
  fetchPaymentAnalytics: (...args: unknown[]) => fetchPaymentAnalytics(...args),
  fetchMRR: (...args: unknown[]) => fetchMRR(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { tenant_id: 'tenant-1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn() },
}));

import {
  useMonthlyRevenueTrend,
  useMonthlyCollectedRevenue,
  usePaymentAnalyticsSummary,
} from '@/hooks/useFinanceAnalytics';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useFinanceAnalytics', () => {
  it('exposes a rejected monthly-revenue request as an error', async () => {
    fetchMonthlyRevenueTrend.mockRejectedValueOnce(new Error('monthly failed'));

    const { result } = renderHook(() => useMonthlyRevenueTrend(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
  });

  it('exposes a rejected payment-summary request as an error', async () => {
    fetchPaymentAnalytics.mockRejectedValueOnce(new Error('payments failed'));

    const { result } = renderHook(() => usePaymentAnalyticsSummary(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
  });

  it('returns the exact payment-date collection series', async () => {
    fetchMRR.mockResolvedValueOnce({
      currency: 'KES',
      current_mrr: '275000.00',
      previous_mrr: '250000.00',
      growth_percentage: 10,
    });

    const { result } = renderHook(() => useMonthlyCollectedRevenue(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMRR).toHaveBeenCalledTimes(1);
    expect(result.current.data).toEqual({
      currency: 'KES',
      current_mrr: '275000.00',
      previous_mrr: '250000.00',
      growth_percentage: 10,
    });
  });
});
