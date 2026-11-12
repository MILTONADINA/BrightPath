/**
 * FR-008 (BP-GRADE-APPROVE-001): approve or reject one eligible version under
 * configured separation of duties; omitting a stage never auto-approves; a
 * duplicate decision never creates a second outcome. Portal half.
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

const WITH_MODERATION = { id: 'p1', version: 3, moderation_required: true };
const WITHOUT_MODERATION = { id: 'p1', version: 3, moderation_required: false };

function queueItem(state: string, extra: Record<string, unknown> = {}) {
  return {
    learner_name: 'Ama Mensah',
    actor_is_preparer: false,
    reviews: [],
    ...extra,
    version: {
      id: 'v1', assessment_id: 'a1', learner_id: 'l1', version: 3, state, source: 'PORTAL',
      value: '17.0000', value_status: 'ENTERED', max_value: '20.0000', base_version: 2,
      supersedes_version_id: null, correction_of_version_id: null, appeal_id: null,
      reason: null, acted_by: 'teacher-1', acted_at: '2026-11-01T08:00:00.000Z',
    },
  };
}

const page = (policy: unknown, items: unknown[]) =>
  ({ data: { policy, items, pagination: 'LIVE_KEYSET', next_cursor: null } });

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><GradeLifecycleReviewPanel assessmentId="a1" /></QueryClientProvider>);
}

describe('FR-008 grade approval (portal)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('with moderation configured a SUBMITTED version offers no approval (no stage skipped)', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page(WITH_MODERATION, [queueItem('SUBMITTED')]) as never);
    renderPanel();
    await screen.findByTestId('stage-MODERATION');
    expect(screen.queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
  });

  it('with moderation configured a MODERATED version is eligible for approval', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page(WITH_MODERATION, [queueItem('MODERATED')]) as never);
    renderPanel();
    expect(await screen.findByRole('button', { name: /approve/i })).toBeInTheDocument();
  });

  it('approve requires a conflict declaration and a non-blank reason, then posts to /decision', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page(WITHOUT_MODERATION, [queueItem('SUBMITTED')]) as never);
    vi.mocked(backendApi.post).mockResolvedValue({ data: { id: 'v2', state: 'APPROVED' } } as never);
    renderPanel();
    const approve = await screen.findByRole('button', { name: /approve/i });
    expect(approve).toBeDisabled();
    await user.click(screen.getByLabelText(/I have no conflict of interest/i));
    await user.type(screen.getByLabelText(/Reason/i), '   ');
    expect(approve).toBeDisabled();
    await user.type(screen.getByLabelText(/Reason/i), 'Marks verified against scripts');
    expect(approve).toBeEnabled();
    await user.click(approve);
    await waitFor(() => expect(backendApi.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = vi.mocked(backendApi.post).mock.calls[0] as [string, any, any];
    expect(url).toBe('/academic-publication/grades/v1/decision');
    expect(body).toMatchObject({ decision: 'APPROVE', reason: 'Marks verified against scripts', conflict_declared: false });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('reject posts a REJECT decision with its reason', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page(WITHOUT_MODERATION, [queueItem('SUBMITTED')]) as never);
    vi.mocked(backendApi.post).mockResolvedValue({ data: { id: 'v2', state: 'REJECTED' } } as never);
    renderPanel();
    await user.click(await screen.findByLabelText(/I have no conflict of interest/i));
    await user.type(screen.getByLabelText(/Reason/i), 'Total exceeds maximum');
    await user.click(screen.getByRole('button', { name: /^reject$/i }));
    await waitFor(() => expect(backendApi.post).toHaveBeenCalledTimes(1));
    expect((vi.mocked(backendApi.post).mock.calls[0] as any[])[1]).toMatchObject({ decision: 'REJECT' });
  });

  it('a duplicate decision is shown as the original outcome', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page(WITHOUT_MODERATION, [queueItem('SUBMITTED', {
      reviews: [{
        id: 'r1', kind: 'APPROVAL', outcome: 'APPROVE', reviewer_id: 'hod-1', reviewer_name: 'Mr Owusu',
        note: 'Checked', conflict_declared: false, base_version: 3, result_version_id: 'v2',
        decided_at: '2026-11-03T10:00:00.000Z',
      }],
    })]) as never);
    vi.mocked(backendApi.post).mockRejectedValue({
      isAxiosError: true, message: 'x',
      response: { status: 409, data: { error: { code: 'GRADE.REVIEW.DUPLICATE', message: 'dup' } } },
    });
    renderPanel();
    await user.click(await screen.findByLabelText(/I have no conflict of interest/i));
    await user.type(screen.getByLabelText(/Reason/i), 'Second attempt');
    await user.click(screen.getByRole('button', { name: /^reject$/i }));
    expect(await screen.findByTestId('original-outcome')).toHaveTextContent(/Approved.*Mr Owusu/);
    expect(screen.getByTestId('review-error-code')).toHaveTextContent('GRADE.REVIEW.DUPLICATE');
  });

  it('an approved version is still pending, not published, and offers no further decision', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page(WITHOUT_MODERATION, [queueItem('APPROVED')]) as never);
    renderPanel();
    expect(await screen.findByTestId('pending-not-published-chip')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
  });
});
