import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/exams', () => ({
  fetchTermsForCompleteness: vi.fn().mockResolvedValue([
    { id: 'term1', name: 'Term 1' },
  ]),
  fetchClassesForCompleteness: vi.fn().mockResolvedValue([
    { id: 'class1', name: 'Grade 1A' },
  ]),
  fetchSubjectsForCompleteness: vi.fn().mockResolvedValue([
    { id: 'subj1', name: 'Mathematics' },
  ]),
  fetchGradeCompletenessData: vi.fn().mockResolvedValue([]),
  fetchMissingGrades: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useCompletenessTerms,
  useCompletenessClasses,
  useCompletenessSubjects,
  useGradeCompletenessData,
  getMissingGradesForAssessment,
} from '@/hooks/useGradeCompleteness';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useGradeCompleteness', () => {
  it('useCompletenessTerms returns query result', () => {
    const { result } = renderHook(() => useCompletenessTerms(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useCompletenessClasses returns query result', () => {
    const { result } = renderHook(() => useCompletenessClasses(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useCompletenessSubjects returns query result', () => {
    const { result } = renderHook(() => useCompletenessSubjects(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useGradeCompletenessData is disabled without termId', () => {
    const { result } = renderHook(() => useGradeCompletenessData(undefined), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useGradeCompletenessData fetches when termId provided', () => {
    const { result } = renderHook(() => useGradeCompletenessData('term1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('getMissingGradesForAssessment is an async function', () => {
    expect(typeof getMissingGradesForAssessment).toBe('function');
    const ret = getMissingGradesForAssessment('t1', 'a1', 's1', 'c1');
    expect(ret).toBeInstanceOf(Promise);
  });
});
