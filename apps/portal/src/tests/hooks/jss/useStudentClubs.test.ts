import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/institution', () => ({
  fetchStudentClubs: vi.fn().mockResolvedValue([]),
  createStudentClub: vi.fn().mockResolvedValue({ id: 'c1' }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useStudentClubs } from '@/hooks/jss/useStudentClubs';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useStudentClubs', () => {
  it('returns result without args', () => {
    const { result } = renderHook(() => useStudentClubs(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('exposes createMutation with tenantId and category', () => {
    const { result } = renderHook(() => useStudentClubs('t1', 'all'), { wrapper });
    expect(result.current).toHaveProperty('createMutation');
  });

  it('is not loading when tenantId is missing', () => {
    const { result } = renderHook(() => useStudentClubs(undefined), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });

  it('accepts a specific category', () => {
    const { result } = renderHook(() => useStudentClubs('t1', 'sports'), { wrapper });
    expect(result.current).toBeDefined();
  });
});
