import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockGenerateStudentReport } = vi.hoisted(() => ({
  mockGenerateStudentReport: vi.fn().mockResolvedValue({ report: { id: 'r1', name: 'Alice Report' } }),
}));

vi.mock('@/lib/api/reports', () => ({ generateStudentReport: mockGenerateStudentReport }));

import { useStudentReport } from '@/hooks/useStudentReport';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useStudentReport', () => {
  it('passes the selected term row ID to report composition', async () => {
    const { result } = renderHook(() => useStudentReport('student-row-uuid', 'term-row-uuid'), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ id: 'r1', name: 'Alice Report' }));
    expect(mockGenerateStudentReport).toHaveBeenCalledTimes(1);
    expect(mockGenerateStudentReport).toHaveBeenCalledWith('student-row-uuid', 'term-row-uuid');
  });

  it('is disabled when studentId is undefined', () => {
    const { result } = renderHook(() => useStudentReport(undefined, 'term-row-uuid'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is disabled when no term is selected', () => {
    const { result } = renderHook(() => useStudentReport('student-row-uuid'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('includes isError and error properties', () => {
    const { result } = renderHook(() => useStudentReport('s1', 'term1'), { wrapper });
    expect(result.current).toHaveProperty('isError');
    expect(result.current).toHaveProperty('error');
  });
});
