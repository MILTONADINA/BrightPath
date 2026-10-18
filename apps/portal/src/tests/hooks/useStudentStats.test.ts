import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/grades', () => ({
  fetchStudentStats: vi.fn().mockResolvedValue({
    average: 75,
    total_marks: 750,
    max_marks: 1000,
    subjects: [],
  }),
}));

import * as studentStatsModule from '@/hooks/useStudentStats';
const { useStudentStats } = studentStatsModule;

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useStudentStats', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useStudentStats('s1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional classSectionId and termId', () => {
    const { result } = renderHook(
      () => useStudentStats('s1', 'cs1', 'term1'),
      { wrapper }
    );
    expect(result.current).toHaveProperty('data');
  });

  it('is enabled when studentId is provided', () => {
    const { result } = renderHook(() => useStudentStats('s1'), { wrapper });
    expect(result.current.status).not.toBe('disabled');
  });
});

describe('letter grades (INV-CONTRACT-006)', () => {
  // This module used to export calculateGrade(percentage), a private 12-band
  // ladder (A, A-, B+, B, B-, C+, C, C-, D+, D, D-, E) matching no backend
  // definition and no tenant's grading_systems.grade_ranges. The parent
  // dashboard lettered its term average through it, so 82% read "A-" to the
  // parent and the backend-stamped "B" to the student on the same marks.
  // Letters for aggregates now come from the school's own bands via
  // letterFromScale; re-adding a hardcoded ladder here re-opens the defect.
  it('exports no client-side letter-grade ladder', () => {
    expect(
      (studentStatsModule as Record<string, unknown>).calculateGrade
    ).toBeUndefined();
  });
});
