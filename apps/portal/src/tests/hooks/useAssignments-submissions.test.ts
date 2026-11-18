import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

/**
 * Both wrappers took a leading `_tenantId` they never read, and BOTH call sites
 * omitted it. The failures were not symmetric:
 *
 *   gradeSubmissionRPC(data)  -> gradeData undefined -> TypeError on
 *       `gradeData.submission_id` BEFORE any HTTP call. A teacher's Grade
 *       button could never work.
 *   returnSubmissionWithFeedback(id, feedback) -> the id landed in _tenantId
 *       and the FEEDBACK TEXT became the submission id, so the request went to
 *       /assignments/submissions/<the teacher's prose>/return.
 *
 * The portal typecheck script compiles zero files, so nothing caught either.
 */
const api = vi.hoisted(() => ({
  gradeSubmissionRPC: vi.fn(async (..._args: unknown[]) => ({ id: 'sub-1' })),
  returnSubmissionWithFeedback: vi.fn(async (..._args: unknown[]) => ({ id: 'sub-1' })),
}));

vi.mock('@/lib/api/assignments', () => api);
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useGradeSubmission, useReturnSubmission } from '@/hooks/useAssignments/submissions';

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(
    QueryClientProvider,
    { client: new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }) },
    children,
  );

describe('assignment submission mutations', () => {
  beforeEach(() => {
    api.gradeSubmissionRPC.mockClear();
    api.returnSubmissionWithFeedback.mockClear();
  });

  it('REGRESSION: grading passes the grade payload as the FIRST argument', async () => {
    const { result } = renderHook(() => useGradeSubmission(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ submission_id: 'sub-1', score: 85 });
    });

    // Exactly one argument, and it is the payload — not a tenant id with the
    // payload in slot two, and not the payload in slot two with nothing in one.
    expect(api.gradeSubmissionRPC).toHaveBeenCalledWith({
      submission_id: 'sub-1',
      score: 85,
    });
    expect(api.gradeSubmissionRPC.mock.calls[0]).toHaveLength(1);
  });

  it('REGRESSION: returning sends the submission ID, never the feedback text', async () => {
    const { result } = renderHook(() => useReturnSubmission(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({
        submissionId: 'sub-1',
        score: 70,
        feedback: 'Redo section 3',
      });
    });

    await waitFor(() =>
      expect(api.returnSubmissionWithFeedback).toHaveBeenCalledWith(
        'sub-1',
        expect.objectContaining({ score: 70, feedback: 'Redo section 3' }),
      ),
    );
    // The id must be first: it is interpolated into the URL path.
    expect(api.returnSubmissionWithFeedback.mock.calls[0][0]).toBe('sub-1');
  });

  it('returning without feedback still targets the submission', async () => {
    const { result } = renderHook(() => useReturnSubmission(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ submissionId: 'sub-2', score: 0 });
    });
    expect(api.returnSubmissionWithFeedback.mock.calls[0][0]).toBe('sub-2');
  });
});
