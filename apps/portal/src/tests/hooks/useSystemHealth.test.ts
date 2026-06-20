import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/analytics', () => ({
  fetchSystemHealthMetrics: vi.fn().mockResolvedValue([]),
}));

import { useSystemHealth } from '@/hooks/useSystemHealth';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSystemHealth', () => {
  it('returns metrics, isLoading and error', () => {
    const { result } = renderHook(() => useSystemHealth(), { wrapper });
    expect(result.current).toHaveProperty('metrics');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useSystemHealth(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('does not expose a write path (read-only snapshot)', () => {
    const { result } = renderHook(() => useSystemHealth(), { wrapper });
    expect(result.current).not.toHaveProperty('recordMetric');
  });

  it('accepts optional tenantId parameter', () => {
    const { result } = renderHook(() => useSystemHealth('t1'), { wrapper });
    expect(result.current).toHaveProperty('metrics');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('works without tenantId', () => {
    const { result } = renderHook(() => useSystemHealth(undefined), { wrapper });
    expect(result.current).toHaveProperty('metrics');
  });
});
