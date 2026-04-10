import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/institution', () => ({
  fetchJSSPracticalAssessments: vi.fn().mockResolvedValue([]),
  createJSSPracticalAssessment: vi.fn().mockResolvedValue({ id: 'p1' }),
  fetchJSSPracticalScores: vi.fn().mockResolvedValue([]),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { usePracticalAssessments } from '@/hooks/jss/usePracticalAssessments';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('usePracticalAssessments', () => {
  it('returns result without args', () => {
    const { result } = renderHook(() => usePracticalAssessments(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('exposes assessments, scores, isLoading, error, createMutation', () => {
    const { result } = renderHook(() => usePracticalAssessments('t1', 'a1'), { wrapper });
    expect(result.current).toHaveProperty('assessments');
    expect(result.current).toHaveProperty('scores');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('createMutation');
  });

  it('is not loading when tenantId is missing', () => {
    const { result } = renderHook(() => usePracticalAssessments(undefined), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });
});
