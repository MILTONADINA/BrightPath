import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  fetchMonthlyRevenueTrend: vi.fn().mockResolvedValue([]),
  fetchMRR: vi.fn().mockResolvedValue(50000),
  fetchAvgInvoice: vi.fn().mockResolvedValue(1200),
  fetchCollectionRate: vi.fn().mockResolvedValue(0.88),
  fetchSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchPaymentMethodDistribution: vi.fn().mockResolvedValue([]),
  fetchAllPlanInstances: vi.fn().mockResolvedValue([]),
  fetchAllTenants: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('date-fns')>();
  return { ...actual };
});

import { useSubscriptionAnalytics, useChurnAnalytics } from '@/hooks/useSubscriptionAnalytics';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSubscriptionAnalytics', () => {
  it('returns expected analytics fields', () => {
    const { result } = renderHook(() => useSubscriptionAnalytics(), { wrapper });
    expect(result.current).toHaveProperty('revenueTrend');
    expect(result.current).toHaveProperty('mrr');
    expect(result.current).toHaveProperty('arr');
    expect(result.current).toHaveProperty('avgInvoice');
    expect(result.current).toHaveProperty('collectionRate');
    expect(result.current).toHaveProperty('paymentMethods');
  });

  it('arr is defined as a number', () => {
    const { result } = renderHook(() => useSubscriptionAnalytics(), { wrapper });
    expect(typeof result.current.arr).toBe('number');
  });
});

describe('useChurnAnalytics', () => {
  it('returns subscriptions, tenants, and isLoading', () => {
    const { result } = renderHook(() => useChurnAnalytics(), { wrapper });
    expect(result.current).toHaveProperty('subscriptions');
    expect(result.current).toHaveProperty('tenants');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useChurnAnalytics(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });
});
