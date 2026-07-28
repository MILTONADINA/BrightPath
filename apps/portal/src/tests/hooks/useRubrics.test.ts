import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    profile: { id: 'user-1', tenant_id: 'tenant-abc' },
  })),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

const {
  mockFetchRubrics,
  mockFetchRubricDetails,
  mockCreateRubric,
  mockUpdateRubric,
  mockDeleteRubric,
  mockFetchSubmissionRubricScores,
  mockSaveRubricScore,
  mockCalculateRubricScore,
} = vi.hoisted(() => ({
  mockFetchRubrics: vi.fn().mockResolvedValue([
    { id: 'r1', name: 'Essay Rubric', max_points: 100, is_active: true },
  ]),
  mockFetchRubricDetails: vi.fn().mockResolvedValue({
    id: 'r1', name: 'Essay Rubric', criteria: [],
  }),
  mockCreateRubric: vi.fn().mockResolvedValue({ id: 'r2', name: 'New Rubric' }),
  mockUpdateRubric: vi.fn().mockResolvedValue({ id: 'r1', name: 'Updated' }),
  mockDeleteRubric: vi.fn().mockResolvedValue({ deleted: true }),
  mockFetchSubmissionRubricScores: vi.fn().mockResolvedValue([
    { id: 'sc1', criteria_id: 'c1', points_awarded: 30 },
  ]),
  mockSaveRubricScore: vi.fn().mockResolvedValue({ id: 'sc1' }),
  mockCalculateRubricScore: vi.fn().mockResolvedValue({ total: 85 }),
}));

vi.mock('@/lib/api/rubrics', () => ({
  fetchRubrics: mockFetchRubrics,
  fetchRubricDetails: mockFetchRubricDetails,
  createRubric: mockCreateRubric,
  updateRubric: mockUpdateRubric,
  deleteRubric: mockDeleteRubric,
  fetchSubmissionRubricScores: mockFetchSubmissionRubricScores,
  saveRubricScore: mockSaveRubricScore,
  calculateRubricScore: mockCalculateRubricScore,
}));

import {
  useRubrics,
  useRubricDetails,
  useCreateRubric,
  useUpdateRubric,
  useDeleteRubric,
  useSubmissionRubricScores,
  useSaveRubricScore,
  useCalculateRubricScore,
} from '@/hooks/useRubrics';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useRubrics hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      profile: { id: 'user-1', tenant_id: 'tenant-abc' },
    } as never);
    // Restore mock implementations after clearAllMocks
    mockFetchRubrics.mockResolvedValue([
      { id: 'r1', name: 'Essay Rubric', max_points: 100, is_active: true },
    ]);
    mockFetchRubricDetails.mockResolvedValue({ id: 'r1', name: 'Essay Rubric', criteria: [] });
    mockCreateRubric.mockResolvedValue({ id: 'r2', name: 'New Rubric' });
    mockUpdateRubric.mockResolvedValue({ id: 'r1', name: 'Updated' });
    mockDeleteRubric.mockResolvedValue({ deleted: true });
    mockFetchSubmissionRubricScores.mockResolvedValue([
      { id: 'sc1', criteria_id: 'c1', points_awarded: 30 },
    ]);
    mockSaveRubricScore.mockResolvedValue({ id: 'sc1' });
    mockCalculateRubricScore.mockResolvedValue({ total: 85 });
  });

  // =========================================================================
  // useRubrics
  // =========================================================================
  describe('useRubrics', () => {
    it('fetches rubrics when tenant_id present', async () => {
      const { result } = renderHook(() => useRubrics(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toHaveLength(1);
      expect(result.current.data?.[0].name).toBe('Essay Rubric');
    });

    it('is disabled when no tenant_id', () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useRubrics(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.data).toBeUndefined();
      expect(mockFetchRubrics).not.toHaveBeenCalled();
    });

    it('passes activeOnly option to API', async () => {
      renderHook(() => useRubrics({ activeOnly: true }), {
        wrapper: makeWrapper(),
      });

      await act(async () => {});
      expect(mockFetchRubrics).toHaveBeenCalledWith('tenant-abc', true);
    });
  });

  // =========================================================================
  // useRubricDetails
  // =========================================================================
  describe('useRubricDetails', () => {
    it('fetches rubric details when rubricId provided', async () => {
      const { result } = renderHook(() => useRubricDetails('r1'), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data?.name).toBe('Essay Rubric');
    });

    it('is disabled when rubricId is empty', () => {
      const { result } = renderHook(() => useRubricDetails(''), {
        wrapper: makeWrapper(),
      });

      expect(result.current.data).toBeUndefined();
    });
  });

  // =========================================================================
  // useCreateRubric
  // =========================================================================
  describe('useCreateRubric', () => {
    it('returns mutate function', () => {
      const { result } = renderHook(() => useCreateRubric(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.mutate).toBeTypeOf('function');
    });

    it('calls createRubric with correct args', async () => {
      const { result } = renderHook(() => useCreateRubric(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ name: 'Science Rubric', max_points: 50 } as never);
      });

      await act(async () => {});
      expect(mockCreateRubric).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Science Rubric' }),
        'tenant-abc',
        'user-1'
      );
    });

    it('shows success toast on create', async () => {
      const { result } = renderHook(() => useCreateRubric(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ name: 'New Rubric', max_points: 100 } as never);
      });

      await act(async () => {});
      expect(toast.success).toHaveBeenCalledWith(
        expect.stringContaining('created')
      );
    });

    it('shows error toast on failure', async () => {
      mockCreateRubric.mockRejectedValue(new Error('Permission denied'));

      const { result } = renderHook(() => useCreateRubric(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ name: 'Rubric' } as never);
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to create rubric')
      );
    });

    it('shows one duplicate-specific error only after a rejected write', async () => {
      mockCreateRubric.mockRejectedValue(new Error('write failed'));

      const { result } = renderHook(() => useCreateRubric(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({
          name: 'Essay Rubric (Copy)',
          max_points: 100,
          toastMessages: {
            success: 'Duplicated "Essay Rubric"',
            error: 'Failed to duplicate "Essay Rubric"',
          },
        });
      });

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Failed to duplicate "Essay Rubric"');
      });
      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(toast.success).not.toHaveBeenCalled();
    });

    it('throws when not authenticated', async () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useCreateRubric(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ name: 'Rubric' } as never);
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // useUpdateRubric
  // =========================================================================
  describe('useUpdateRubric', () => {
    it('calls updateRubric with id and data', async () => {
      const { result } = renderHook(() => useUpdateRubric(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ id: 'r1', name: 'Updated Rubric', is_active: false });
      });

      await act(async () => {});
      expect(mockUpdateRubric).toHaveBeenCalledWith(
        'r1',
        expect.objectContaining({ name: 'Updated Rubric', is_active: false })
      );
    });

    it('shows success toast on update', async () => {
      const { result } = renderHook(() => useUpdateRubric(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ id: 'r1', name: 'Updated' });
      });

      await act(async () => {});
      expect(toast.success).toHaveBeenCalledWith(
        expect.stringContaining('updated')
      );
    });

    it('shows error toast on failure', async () => {
      mockUpdateRubric.mockRejectedValue(new Error('Update failed'));

      const { result } = renderHook(() => useUpdateRubric(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ id: 'r1', name: 'Updated' });
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to update rubric')
      );
    });
  });

  // =========================================================================
  // useDeleteRubric
  // =========================================================================
  describe('useDeleteRubric', () => {
    it('calls deleteRubric with the id', async () => {
      const { result } = renderHook(() => useDeleteRubric(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate('r1');
      });

      await act(async () => {});
      expect(mockDeleteRubric).toHaveBeenCalledWith('r1');
    });

    it('shows success toast on delete', async () => {
      const { result } = renderHook(() => useDeleteRubric(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate('r1');
      });

      await act(async () => {});
      expect(toast.success).toHaveBeenCalledWith(
        expect.stringContaining('deleted')
      );
    });
  });

  // =========================================================================
  // useSubmissionRubricScores
  // =========================================================================
  describe('useSubmissionRubricScores', () => {
    it('fetches scores for a submission', async () => {
      const { result } = renderHook(
        () => useSubmissionRubricScores('sub-1'),
        { wrapper: makeWrapper() }
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data?.[0].criteria_id).toBe('c1');
    });

    it('is disabled when submissionId is empty', () => {
      const { result } = renderHook(
        () => useSubmissionRubricScores(''),
        { wrapper: makeWrapper() }
      );

      expect(result.current.data).toBeUndefined();
    });
  });

  // =========================================================================
  // useSaveRubricScore
  // =========================================================================
  describe('useSaveRubricScore', () => {
    it('calls saveRubricScore with correct data', async () => {
      const { result } = renderHook(() => useSaveRubricScore(), {
        wrapper: makeWrapper(),
      });

      const scoreData = {
        submission_id: 'sub-1',
        criteria_id: 'c1',
        points_awarded: 35,
      };

      await act(async () => {
        result.current.mutate(scoreData);
      });

      await act(async () => {});
      expect(mockSaveRubricScore).toHaveBeenCalledWith(scoreData, 'tenant-abc');
    });
  });

  // =========================================================================
  // useCalculateRubricScore
  // =========================================================================
  describe('useCalculateRubricScore', () => {
    it('calls calculateRubricScore with submissionId', async () => {
      const { result } = renderHook(() => useCalculateRubricScore(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate('sub-1');
      });

      await act(async () => {});
      expect(mockCalculateRubricScore).toHaveBeenCalledWith('sub-1');
    });
  });
});
