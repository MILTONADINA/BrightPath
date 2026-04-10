import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/institution', () => ({
  fetchCareerExplorationActivities: vi.fn().mockResolvedValue([]),
  createCareerExplorationActivity: vi.fn().mockResolvedValue({ id: 'a1' }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useCareerExploration } from '@/hooks/jss/useCareerExploration';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCareerExploration', () => {
  it('returns result without tenantId', () => {
    const { result } = renderHook(() => useCareerExploration(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('exposes activities, isLoading, error, createMutation', () => {
    const { result } = renderHook(() => useCareerExploration('t1'), { wrapper });
    expect(result.current).toHaveProperty('activities');
    expect(result.current).toHaveProperty('upcomingActivities');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('createMutation');
  });

  it('is not loading when tenantId is missing', () => {
    const { result } = renderHook(() => useCareerExploration(undefined), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });
});
