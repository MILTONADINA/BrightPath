import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/features/usageTracking', () => ({
  getUsageSummary: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/features/planMatrix', () => ({
  PlanCode: {},
}));

import { useAIUsageSummary } from '@/hooks/useAIUsageSummary';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAIUsageSummary', () => {
  it('returns result without args', () => {
    const { result } = renderHook(() => useAIUsageSummary(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useAIUsageSummary('t1', 'starter'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when tenantId is missing', () => {
    const { result } = renderHook(() => useAIUsageSummary(undefined, 'starter'), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });

  it('is disabled when planTier is missing', () => {
    const { result } = renderHook(() => useAIUsageSummary('t1', undefined), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });
});
