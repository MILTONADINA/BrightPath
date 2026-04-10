import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/reports', () => ({
  generateStudentReport: vi.fn().mockResolvedValue({ report: { id: 'r1', name: 'Alice Report' } }),
}));

import { useStudentReport } from '@/hooks/useStudentReport';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useStudentReport', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useStudentReport('s1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional termId', () => {
    const { result } = renderHook(() => useStudentReport('s1', 'term1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when studentId is undefined', () => {
    const { result } = renderHook(() => useStudentReport(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('includes isError and error properties', () => {
    const { result } = renderHook(() => useStudentReport('s1'), { wrapper });
    expect(result.current).toHaveProperty('isError');
    expect(result.current).toHaveProperty('error');
  });
});
