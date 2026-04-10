import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/plans', () => ({
  fetchPlatformPlans: vi.fn().mockResolvedValue([]),
}));

import { usePlatformPlans } from '@/hooks/usePlatformPlans';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('usePlatformPlans', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => usePlatformPlans(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('has isFetching and status fields', () => {
    const { result } = renderHook(() => usePlatformPlans(), { wrapper });
    expect(result.current).toHaveProperty('isFetching');
    expect(result.current).toHaveProperty('status');
  });

  it('reports a known status value', () => {
    const { result } = renderHook(() => usePlatformPlans(), { wrapper });
    expect(['loading', 'success', 'error', 'pending']).toContain(result.current.status);
  });
});
