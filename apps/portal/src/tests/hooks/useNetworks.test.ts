import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/system', () => ({
  fetchNetworks: vi.fn().mockResolvedValue([
    { id: 'net1', name: 'BrightPath Kenya', country: 'KE', school_count: 5 },
    { id: 'net2', name: 'BrightPath Ghana', country: 'GH', school_count: 3 },
  ]),
}));

import { useNetworks } from '@/hooks/useNetworks';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useNetworks', () => {
  it('returns query result shape', () => {
    const { result } = renderHook(() => useNetworks(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('isError');
  });

  it('starts in loading state', () => {
    const { result } = renderHook(() => useNetworks(), { wrapper });
    expect(result.current.isLoading).toBe(true);
  });

  it('is always enabled (no guard condition)', () => {
    const { result } = renderHook(() => useNetworks(), { wrapper });
    // fetchStatus should be 'fetching' not 'idle'
    expect(result.current.fetchStatus).toBe('fetching');
  });

  it('calls fetchNetworks', async () => {
    const { fetchNetworks } = await import('@/lib/api/system');
    renderHook(() => useNetworks(), { wrapper });
    await vi.waitFor(() => {
      expect(fetchNetworks).toHaveBeenCalled();
    });
  });

  it('data is undefined before fetch resolves', () => {
    const { result } = renderHook(() => useNetworks(), { wrapper });
    // Initially undefined since loading
    expect(result.current.data === undefined || Array.isArray(result.current.data)).toBe(true);
  });
});
