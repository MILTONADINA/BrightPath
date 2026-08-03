import { describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const fetchMonthlyRevenueTrend = vi.fn();
const fetchPaymentAnalytics = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  fetchMonthlyRevenueTrend: (...args: unknown[]) => fetchMonthlyRevenueTrend(...args),
  fetchPaymentAnalytics: (...args: unknown[]) => fetchPaymentAnalytics(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { tenant_id: 'tenant-1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn() },
}));

import {
  useMonthlyRevenueTrend,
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
});
