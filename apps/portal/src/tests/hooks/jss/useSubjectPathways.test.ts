import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/institution', () => ({
  fetchSubjectPathways: vi.fn().mockResolvedValue([]),
}));

import { useSubjectPathways } from '@/hooks/jss/useSubjectPathways';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSubjectPathways', () => {
  it('returns result without args', () => {
    const { result } = renderHook(() => useSubjectPathways(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useSubjectPathways('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is not loading when tenantId is missing', () => {
    const { result } = renderHook(() => useSubjectPathways(undefined), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });
});
