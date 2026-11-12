/**
 * US-01.7 (BP-GRADE-MODERATE-AC-001): a moderator records a configured
 * moderation outcome with author and reviewer provenance; a conflicted
 * reviewer is refused, a revision request never publishes, and an
 * unknown-outcome retry reuses the same intent. Portal half.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));

import { backendApi } from '@/lib/api/backendApi';
import { GradeLifecycleReviewPanel } from '@/components/grades/lifecycle-review/GradeLifecycleReviewPanel';

const POLICY = { id: 'p1', version: 3, moderation_required: true };

function queueItem(state: string, extra: Record<string, unknown> = {}) {
  return {
    learner_name: 'Kwame Boateng',
    actor_is_preparer: false,
    reviews: [],
    ...extra,
    version: {
      id: 'v7', assessment_id: 'a1', learner_id: 'l7', version: 4, state, source: 'REVIEW',
      value: null, value_status: 'NOT_ENTERED', max_value: '50.0000', base_version: 3,
      supersedes_version_id: null, correction_of_version_id: null, appeal_id: null,
      reason: null, acted_by: 'moderator-9', acted_at: '2026-11-02T08:00:00.000Z',
    },
  };
}

const page = (items: unknown[]) => ({ data: { policy: POLICY, items, pagination: 'LIVE_KEYSET', next_cursor: null } });

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><GradeLifecycleReviewPanel assessmentId="a1" /></QueryClientProvider>);
}

async function fillConfirm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByLabelText(/I have no conflict of interest/i));
  await user.click(screen.getByLabelText(/^Confirm/i));
}

describe('US-01.7 record a configured moderation outcome', () => {
  beforeEach(() => vi.clearAllMocks());

  it('a reviewer the server finds conflicted sees the refusal and its code', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page([queueItem('SUBMITTED')]) as never);
    vi.mocked(backendApi.post).mockRejectedValue({
      isAxiosError: true, message: 'x',
      response: { status: 403, data: { error: { code: 'GRADE.REVIEW.CONFLICT', message: 'conflict' } } },
    });
    renderPanel();
    await fillConfirm(user);
    await user.click(screen.getByRole('button', { name: /record moderation outcome/i }));
    expect(await screen.findByText('Reviewer conflict')).toBeInTheDocument();
    expect(screen.getByTestId('review-error-code')).toHaveTextContent('GRADE.REVIEW.CONFLICT');
  });

  it('a preparer cannot moderate their own grade', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page([queueItem('SUBMITTED', { actor_is_preparer: true })]) as never);
    renderPanel();
    expect(await screen.findByTestId('moderation-blocked-reason')).toHaveTextContent(/cannot moderate it/i);
    expect(screen.getByRole('button', { name: /record moderation outcome/i })).toBeDisabled();
  });

  it('a returned version shows the reviewer note with reviewer provenance and stays unpublished', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page([queueItem('RETURNED', {
      reviews: [{
        id: 'r1', kind: 'MODERATION', outcome: 'REVISION_REQUESTED', reviewer_id: 'moderator-9',
        reviewer_name: 'Mrs Adjei', note: 'Recount section B', conflict_declared: false,
        base_version: 3, result_version_id: 'v7', decided_at: '2026-11-02T08:00:00.000Z',
      }],
    })]) as never);
    renderPanel();
    expect(await screen.findByTestId('reviewer-note-r1')).toHaveTextContent('Recount section B');
    expect(screen.getByTestId('reviewer-provenance')).toHaveTextContent('Mrs Adjei');
    expect(screen.getByTestId('grade-state-chip')).toHaveTextContent('Revision requested');
    expect(screen.getByTestId('pending-not-published-chip')).toBeInTheDocument();
    expect(screen.getByText(/Not entered/)).toBeInTheDocument();
  });

  it('a retry after an unknown outcome reuses the same intent_id', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page([queueItem('SUBMITTED')]) as never);
    vi.mocked(backendApi.post)
      .mockRejectedValueOnce({ isAxiosError: true, message: 'Network Error' })
      .mockResolvedValueOnce({ data: { id: 'v8', state: 'MODERATED' } } as never);
    renderPanel();
    await fillConfirm(user);
    const submit = screen.getByRole('button', { name: /record moderation outcome/i });
    await user.click(submit);
    expect(await screen.findByText('Outcome unknown')).toBeInTheDocument();
    await user.click(submit);
    await waitFor(() => expect(backendApi.post).toHaveBeenCalledTimes(2));
    const first = (vi.mocked(backendApi.post).mock.calls[0] as any[])[1].intent_id;
    const second = (vi.mocked(backendApi.post).mock.calls[1] as any[])[1].intent_id;
    expect(second).toBe(first);
  });
});
