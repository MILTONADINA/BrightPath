import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Feature 64 cutover: useAssignmentSubmissionsData only reads the assignment
// header and offers the bulk download. Marking/returning/stats/filtering moved
// to the journey grader workspace, so those are no longer part of this hook.
const { mockUseAssignment, mockBulkMutate } = vi.hoisted(() => ({
  mockUseAssignment: vi.fn(),
  mockBulkMutate: vi.fn(),
}));

vi.mock('@/hooks/useAssignments', () => ({
  useAssignment: mockUseAssignment,
  useBulkDownloadSubmissions: vi.fn().mockReturnValue({
    mutate: mockBulkMutate,
    isPending: false,
  }),
}));

import { useAssignmentSubmissionsData } from '@/hooks/useAssignmentSubmissions';

const ASSIGNMENT_ID = '11111111-2222-4333-8444-555555555555';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAssignmentSubmissionsData', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAssignment.mockReturnValue({
      data: { id: ASSIGNMENT_ID, title: 'Math HW', max_score: 100 },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('returns assignment data for a valid assignment id', () => {
    const { result } = renderHook(() => useAssignmentSubmissionsData(ASSIGNMENT_ID), { wrapper });
    expect(result.current).toHaveProperty('assignment');
    expect(result.current.assignment?.id).toBe(ASSIGNMENT_ID);
    expect(result.current.assignmentId).toBe(ASSIGNMENT_ID);
    expect(mockUseAssignment).toHaveBeenCalledWith(ASSIGNMENT_ID);
  });

  it('returns loading state', () => {
    const { result } = renderHook(() => useAssignmentSubmissionsData(ASSIGNMENT_ID), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current.isLoading).toBe(false);
  });

  it('keeps the reads idle for an incomplete assignment id', () => {
    const { result } = renderHook(() => useAssignmentSubmissionsData('asgn1'), { wrapper });
    expect(result.current.assignmentId).toBe('');
    expect(result.current.isLoading).toBe(false);
    expect(mockUseAssignment).toHaveBeenCalledWith('');
  });

  it('downloadAllSubmissions requests the bulk download for the assignment', () => {
    const { result } = renderHook(() => useAssignmentSubmissionsData(ASSIGNMENT_ID), { wrapper });
    expect(typeof result.current.downloadAllSubmissions).toBe('function');
    result.current.downloadAllSubmissions();
    expect(mockBulkMutate).toHaveBeenCalledWith(ASSIGNMENT_ID);
    expect(result.current.isDownloading).toBe(false);
  });

  it('downloadAllSubmissions does nothing for an invalid assignment id', () => {
    const { result } = renderHook(() => useAssignmentSubmissionsData('asgn1'), { wrapper });
    result.current.downloadAllSubmissions();
    expect(mockBulkMutate).not.toHaveBeenCalled();
  });
});
