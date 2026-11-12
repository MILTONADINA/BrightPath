/**
 * US-01.8 (BP-GRADE-APPROVE-AC-001): approve as the preparer, through another
 * held role, on a stale version and twice: denied or collapsed to one
 * outcome; an independent authorised reviewer succeeds. Portal half.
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

const POLICY = { id: 'p1', version: 1, moderation_required: false };

function queueItem(extra: Record<string, unknown> = {}) {
  return {
    learner_name: 'Esi Asante',
    actor_is_preparer: false,
    reviews: [],
    ...extra,
    version: {
      id: 'v5', assessment_id: 'a1', learner_id: 'l5', version: 2, state: 'SUBMITTED', source: 'PORTAL',
      value: '9.0000', value_status: 'ENTERED', max_value: '10.0000', base_version: 1,
      supersedes_version_id: null, correction_of_version_id: null, appeal_id: null,
      reason: null, acted_by: 'teacher-2', acted_at: '2026-11-01T08:00:00.000Z',
    },
  };
}

const page = (items: unknown[]) => ({ data: { policy: POLICY, items, pagination: 'LIVE_KEYSET', next_cursor: null } });
const refusal = (status: number, code: string) => ({
  isAxiosError: true, message: code, response: { status, data: { error: { code, message: code } } },
});

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><GradeLifecycleReviewPanel assessmentId="a1" /></QueryClientProvider>);
}

async function prepareDecision(user: ReturnType<typeof userEvent.setup>, reason = 'Verified') {
  await user.click(await screen.findByLabelText(/I have no conflict of interest/i));
  await user.type(screen.getByLabelText(/Reason/i), reason);
}

describe('US-01.8 approve or reject under separation of duties', () => {
  beforeEach(() => vi.clearAllMocks());

  it('the preparer sees the approve control disabled with the reason', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page([queueItem({ actor_is_preparer: true })]) as never);
    renderPanel();
    const approve = await screen.findByRole('button', { name: /approve/i });
    expect(approve).toBeDisabled();
    expect(screen.getByTestId('approval-blocked-reason')).toHaveTextContent(/cannot approve or reject/i);
    expect(approve).toHaveAttribute('aria-describedby', 'approval-blocked-v5');
  });

  it('an unknown separation-of-duties answer is treated as blocked (deny by default)', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page([queueItem({ actor_is_preparer: undefined })]) as never);
    renderPanel();
    expect(await screen.findByRole('button', { name: /approve/i })).toBeDisabled();
    expect(screen.getByTestId('approval-blocked-reason')).toHaveTextContent(/unavailable/i);
  });

  it('a submitter through another held role is refused by the server and its code is shown', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page([queueItem()]) as never);
    vi.mocked(backendApi.post).mockRejectedValue(refusal(403, 'GRADE.APPROVAL.SELF_FORBIDDEN'));
    renderPanel();
    await prepareDecision(user);
    await user.click(screen.getByRole('button', { name: /approve/i }));
    expect(await screen.findByText('Self-approval is not allowed')).toBeInTheDocument();
    expect(screen.getByTestId('review-error-code')).toHaveTextContent('GRADE.APPROVAL.SELF_FORBIDDEN');
  });

  it('revoked authority is shown as not permitted with its code', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page([queueItem()]) as never);
    vi.mocked(backendApi.post).mockRejectedValue(refusal(403, 'ACADEMIC.CAPABILITY.NOT_GRANTED'));
    renderPanel();
    await prepareDecision(user);
    await user.click(screen.getByRole('button', { name: /approve/i }));
    expect(await screen.findByText('Not permitted')).toBeInTheDocument();
    expect(screen.getByTestId('review-error-code')).toHaveTextContent('ACADEMIC.CAPABILITY.NOT_GRANTED');
  });

  it('a stale version is refused with the stale-base view', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page([queueItem()]) as never);
    vi.mocked(backendApi.post).mockRejectedValue(refusal(409, 'GRADE.VERSION.STALE_BASE'));
    renderPanel();
    await prepareDecision(user);
    await user.click(screen.getByRole('button', { name: /approve/i }));
    expect(await screen.findByText(/changed since you opened it/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reload current version/i })).toBeInTheDocument();
  });

  it('an independent authorised reviewer succeeds and the queue reloads', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page([queueItem()]) as never);
    vi.mocked(backendApi.post).mockResolvedValue({ data: { id: 'v6', state: 'APPROVED' } } as never);
    renderPanel();
    await prepareDecision(user);
    await user.click(screen.getByRole('button', { name: /approve/i }));
    await waitFor(() => expect(backendApi.post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(vi.mocked(backendApi.get).mock.calls.length).toBeGreaterThanOrEqual(2));
    expect(screen.queryByTestId('review-error')).not.toBeInTheDocument();
  });

  it('a retried approval after a 5xx reuses the same intent, so it cannot create two outcomes', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page([queueItem()]) as never);
    vi.mocked(backendApi.post)
      .mockRejectedValueOnce(refusal(503, 'RELEASE.AUTHORITY.UNAVAILABLE'))
      .mockResolvedValueOnce({ data: { id: 'v6', state: 'APPROVED' } } as never);
    renderPanel();
    await prepareDecision(user, 'Retry me');
    const approve = screen.getByRole('button', { name: /approve/i });
    await user.click(approve);
    await screen.findByTestId('review-error');
    await user.click(approve);
    await waitFor(() => expect(backendApi.post).toHaveBeenCalledTimes(2));
    const calls = vi.mocked(backendApi.post).mock.calls as any[];
    expect(calls[1][1].intent_id).toBe(calls[0][1].intent_id);
    expect(calls[1][2].headers['Idempotency-Key']).toBe(calls[0][2].headers['Idempotency-Key']);
  });
});
