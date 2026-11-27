import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/vendor', () => ({
  vendorService: {
    fetchVendorMetrics: vi.fn().mockResolvedValue({
      totalTenants: 10,
      activeTenants: 8,
      totalRevenue: '60000.00',
      monthlyRecurringRevenue: '5000.00',
      churnRate: null,
      growthRate: null,
    }),
  },
}));

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

import { useVendorMetrics } from '@/hooks/useVendor';

describe('useVendorMetrics', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useVendorMetrics(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useVendorMetrics(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('has isError property', () => {
    const { result } = renderHook(() => useVendorMetrics(), { wrapper });
    expect(result.current).toHaveProperty('isError');
  });

  it('has refetch function', () => {
    const { result } = renderHook(() => useVendorMetrics(), { wrapper });
    expect(typeof result.current.refetch).toBe('function');
  });
});
