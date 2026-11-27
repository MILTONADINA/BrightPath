import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const financialMocks = vi.hoisted(() => ({
  fetchSubscriptionInvoices: vi.fn(),
  fetchSubscriptionPayments: vi.fn(),
}));

vi.mock('@/lib/api/financial', () => financialMocks);
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'owner-1', tenant_id: 'tenant-1' } }),
}));

import { useCompleteSubscriptionBilling } from '@/hooks/useCompleteSubscriptionBilling';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client }, children);
};

describe('useCompleteSubscriptionBilling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    financialMocks.fetchSubscriptionInvoices.mockResolvedValue([]);
    financialMocks.fetchSubscriptionPayments.mockResolvedValue([]);
  });

  it('exposes the exhausted invoice and payment ledgers to report consumers', async () => {
    financialMocks.fetchSubscriptionInvoices.mockResolvedValue([
      { id: 'invoice-new' },
      { id: 'invoice-from-later-page' },
    ]);
    financialMocks.fetchSubscriptionPayments.mockResolvedValue([
      { id: 'payment-new' },
      { id: 'payment-from-later-page' },
    ]);

    const { result } = renderHook(() => useCompleteSubscriptionBilling(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.invoices.map(({ id }) => id)).toEqual([
      'invoice-new',
      'invoice-from-later-page',
    ]);
    expect(result.current.payments.map(({ id }) => id)).toEqual([
      'payment-new',
      'payment-from-later-page',
    ]);
  });

  it('surfaces a failed exhaustive read instead of exposing a partial report', async () => {
    financialMocks.fetchSubscriptionInvoices.mockRejectedValue(
      new Error('invoice cursor stalled'),
    );

    const { result } = renderHook(() => useCompleteSubscriptionBilling(), { wrapper });

    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect((result.current.error as Error).message).toBe('invoice cursor stalled');
    expect(result.current.invoices).toEqual([]);
  });
});
