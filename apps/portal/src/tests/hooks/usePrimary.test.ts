import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/primary', () => ({
  fetchReadingLevelsWithStudents: vi.fn().mockResolvedValue([]),
}));

import { useReadingLevelsWithStudents } from '@/hooks/usePrimary';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useReadingLevelsWithStudents', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useReadingLevelsWithStudents('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useReadingLevelsWithStudents(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is enabled when tenantId is provided', () => {
    const { result } = renderHook(() => useReadingLevelsWithStudents('t1'), { wrapper });
    expect(result.current.fetchStatus).not.toBe('idle');
  });

  it('accepts optional classId parameter', () => {
    const { result } = renderHook(
      () => useReadingLevelsWithStudents('t1', 'class-abc'),
      { wrapper }
    );
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('has isFetching field', () => {
    const { result } = renderHook(() => useReadingLevelsWithStudents('t1'), { wrapper });
    expect(result.current).toHaveProperty('isFetching');
  });
});
