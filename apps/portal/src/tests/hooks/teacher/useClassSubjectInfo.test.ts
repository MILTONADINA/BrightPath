import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: { name: 'Class A', code: 'CA' } }),
  },
}));

import { useClassSubjectInfo } from '@/hooks/teacher/useClassSubjectInfo';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useClassSubjectInfo', () => {
  it('returns result with null classId and subjectId', () => {
    const { result } = renderHook(() => useClassSubjectInfo(null, null), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useClassSubjectInfo('c1', 's1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when classId is null', () => {
    const { result } = renderHook(() => useClassSubjectInfo(null, 's1'), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });

  it('is disabled when subjectId is null', () => {
    const { result } = renderHook(() => useClassSubjectInfo('c1', null), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });
});
