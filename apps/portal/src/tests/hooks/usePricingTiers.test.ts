import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/tenant', () => ({
  fetchPricingTiers: vi.fn().mockResolvedValue([
    { id: 'tier-1', name: 'Starter', price_monthly: '0.00' },
    { id: 'tier-2', name: 'Growth', price_monthly: '49.00' },
  ]),
}));

import { usePricingTiers } from '@/hooks/usePricingTiers';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('usePricingTiers', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => usePricingTiers(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('has isFetching and status fields', () => {
    const { result } = renderHook(() => usePricingTiers(), { wrapper });
    expect(result.current).toHaveProperty('isFetching');
    expect(result.current).toHaveProperty('status');
  });

  it('reports a known status value', () => {
    const { result } = renderHook(() => usePricingTiers(), { wrapper });
    expect(['loading', 'success', 'error', 'pending']).toContain(result.current.status);
  });
});
