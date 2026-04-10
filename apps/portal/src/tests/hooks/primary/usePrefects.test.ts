import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/institution', () => ({
  fetchStudentPrefects: vi.fn().mockResolvedValue([]),
}));

import { usePrefects } from '@/hooks/primary/usePrefects';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('usePrefects', () => {
  it('returns result without args', () => {
    const { result } = renderHook(() => usePrefects(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => usePrefects('t1', 'ay1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when tenantId or academicYearId is missing', () => {
    const { result } = renderHook(() => usePrefects('t1', undefined), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });

  it('is disabled when both params are missing', () => {
    const { result } = renderHook(() => usePrefects(undefined, undefined), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });
});
