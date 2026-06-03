import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/institution', () => ({
  fetchBECEPrepModules: vi.fn().mockResolvedValue([]),
  fetchActiveStudents: vi.fn().mockResolvedValue([]),
}));

import { useBECEPrep } from '@/hooks/jss/useBECEPrep';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useBECEPrep', () => {
  it('returns result when called without args', () => {
    const { result } = renderHook(() => useBECEPrep(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('returns result with tenantId and subject', () => {
    const { result } = renderHook(() => useBECEPrep('t1', 'Mathematics'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('modules');
    expect(result.current).toHaveProperty('students');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
  });

  it('is not loading when tenantId is missing', () => {
    const { result } = renderHook(() => useBECEPrep(undefined), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });
});
