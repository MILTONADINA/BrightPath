import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// useAssignmentSubmissions re-uses hooks from useAssignments — mock that module
vi.mock('@/hooks/useAssignments', () => ({
  useAssignment: vi.fn().mockReturnValue({
    data: { id: 'asgn1', title: 'Math HW', max_score: 100 },
    isLoading: false,
    error: null,
  }),
  useAssignmentSubmissions: vi.fn().mockReturnValue({
    data: [
      {
        id: 'sub1',
        status: 'submitted',
        score: null,
        grade: null,
        feedback: null,
        student: { full_name: 'Alice' },
      },
      {
        id: 'sub2',
        status: 'graded',
        score: 85,
        grade: 'B',
        feedback: 'Good work',
        student: { full_name: 'Bob' },
      },
    ],
    isLoading: false,
    error: null,
  }),
  useGradeSubmission: vi.fn().mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  }),
  useReturnSubmission: vi.fn().mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  }),
  useBulkDownloadSubmissions: vi.fn().mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  }),
}));

import { useAssignmentSubmissionsData } from '@/hooks/useAssignmentSubmissions';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAssignmentSubmissionsData', () => {
  it('returns assignment and submission data', () => {
    const { result } = renderHook(
      () => useAssignmentSubmissionsData('asgn1'),
      { wrapper }
    );
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('assignment');
    expect(result.current.assignment?.id).toBe('asgn1');
  });

  it('returns loading state', () => {
    const { result } = renderHook(
      () => useAssignmentSubmissionsData('asgn1'),
      { wrapper }
    );
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current.isLoading).toBe(false);
  });

  it('computes stats from submissions', () => {
    const { result } = renderHook(
      () => useAssignmentSubmissionsData('asgn1'),
      { wrapper }
    );
    expect(result.current.stats).toBeDefined();
    expect(result.current.stats.total).toBe(2);
    expect(result.current.stats.submitted).toBe(1);
    expect(result.current.stats.graded).toBe(1);
  });

  it('returns filteredSubmissions defaulting to all', () => {
    const { result } = renderHook(
      () => useAssignmentSubmissionsData('asgn1'),
      { wrapper }
    );
    expect(Array.isArray(result.current.filteredSubmissions)).toBe(true);
    expect(result.current.filteredSubmissions).toHaveLength(2);
  });

  it('exposes status filter state and setter', () => {
    const { result } = renderHook(
      () => useAssignmentSubmissionsData('asgn1'),
      { wrapper }
    );
    expect(result.current).toHaveProperty('statusFilter');
    expect(result.current).toHaveProperty('setStatusFilter');
    expect(result.current.statusFilter).toBe('all');
  });

  it('exposes grade dialog controls', () => {
    const { result } = renderHook(
      () => useAssignmentSubmissionsData('asgn1'),
      { wrapper }
    );
    expect(result.current).toHaveProperty('gradeDialogOpen');
    expect(result.current).toHaveProperty('setGradeDialogOpen');
    expect(result.current).toHaveProperty('openGradeDialog');
    expect(result.current).toHaveProperty('handleGrade');
  });

  it('exposes return dialog controls', () => {
    const { result } = renderHook(
      () => useAssignmentSubmissionsData('asgn1'),
      { wrapper }
    );
    expect(result.current).toHaveProperty('returnDialogOpen');
    expect(result.current).toHaveProperty('setReturnDialogOpen');
    expect(result.current).toHaveProperty('openReturnDialog');
    expect(result.current).toHaveProperty('handleReturn');
  });

  it('exposes downloadAllSubmissions helper', () => {
    const { result } = renderHook(
      () => useAssignmentSubmissionsData('asgn1'),
      { wrapper }
    );
    expect(typeof result.current.downloadAllSubmissions).toBe('function');
  });
});
