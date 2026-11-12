/**
 * FR-007 (BP-GRADE-MODERATE-001): record one configured moderation outcome
 * without implicit approval; conflict, stale version and revision request
 * preserve provenance and never publish. Portal half.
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

const MODERATION_POLICY = { id: 'p1', version: 3, moderation_required: true };
const NO_MODERATION_POLICY = { id: 'p1', version: 3, moderation_required: false };

function queueItem(state: string, extra: Record<string, unknown> = {}) {
  return {
    learner_name: 'Ama Mensah',
    actor_is_preparer: false,
    reviews: [],
    ...extra,
    version: {
      id: 'v1', assessment_id: 'a1', learner_id: 'l1', version: 2, state, source: 'PORTAL',
      value: '14.5000', value_status: 'ENTERED', max_value: '20.0000', base_version: 1,
      supersedes_version_id: null, correction_of_version_id: null, appeal_id: null,
      reason: null, acted_by: 'teacher-1', acted_at: '2026-11-01T08:00:00.000Z',
    },
  };
}

function page(policy: unknown, items: unknown[]) {
  return { data: { policy, items, pagination: 'LIVE_KEYSET', next_cursor: null } };
}

function axiosRefusal(status: number, code: string) {
  return { isAxiosError: true, message: code, response: { status, data: { success: false, error: { code, message: code } } } };
}

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><GradeLifecycleReviewPanel assessmentId="a1" /></QueryClientProvider>);
}

describe('FR-007 grade moderation (portal)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('hides the moderation stage entirely when the school policy has none', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page(NO_MODERATION_POLICY, [queueItem('SUBMITTED')]) as never);
    renderPanel();
    expect(await screen.findByTestId('stage-APPROVAL')).toBeInTheDocument();
    expect(screen.queryByTestId('stage-MODERATION')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /record moderation outcome/i })).not.toBeInTheDocument();
  });

  it('offers no stage and no action when the policy is not signed', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page(null, [queueItem('SUBMITTED')]) as never);
    renderPanel();
    expect(await screen.findByTestId('policy-not-signed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /record moderation outcome/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
  });

  it('records a revision request with Idempotency-Key equal to the body intent_id', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page(MODERATION_POLICY, [queueItem('SUBMITTED')]) as never);
    vi.mocked(backendApi.post).mockResolvedValue({ data: { id: 'v2', state: 'RETURNED' } } as never);
    renderPanel();
    const submit = await screen.findByRole('button', { name: /record moderation outcome/i });
    expect(submit).toBeDisabled();
    await user.click(screen.getByLabelText(/I have no conflict of interest/i));
    await user.click(screen.getByLabelText(/Request revision/i));
    await user.type(screen.getByLabelText(/Reviewer note/i), 'Recheck question 4');
    expect(submit).toBeEnabled();
    await user.click(submit);
    await waitFor(() => expect(backendApi.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = vi.mocked(backendApi.post).mock.calls[0] as [string, any, any];
    expect(url).toBe('/academic-publication/grades/v1/moderation');
    expect(body).toMatchObject({ outcome: 'REVISION_REQUESTED', conflict_declared: false, note: 'Recheck question 4' });
    expect(body.intent_id).toEqual(expect.any(String));
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('a declared conflict disables recording and explains why', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page(MODERATION_POLICY, [queueItem('SUBMITTED')]) as never);
    renderPanel();
    await user.click(await screen.findByLabelText(/I have a conflict of interest/i));
    await user.click(screen.getByLabelText(/^Confirm/i));
    expect(screen.getByTestId('conflict-declared-help')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /record moderation outcome/i })).toBeDisabled();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('shows the stale-base error view with the server code and publishes nothing', async () => {
    const user = userEvent.setup();
    vi.mocked(backendApi.get).mockResolvedValue(page(MODERATION_POLICY, [queueItem('SUBMITTED')]) as never);
    vi.mocked(backendApi.post).mockRejectedValue(axiosRefusal(409, 'GRADE.VERSION.STALE_BASE'));
    renderPanel();
    await user.click(await screen.findByLabelText(/I have no conflict of interest/i));
    await user.click(screen.getByLabelText(/^Confirm/i));
    await user.click(screen.getByRole('button', { name: /record moderation outcome/i }));
    expect(await screen.findByText(/changed since you opened it/i)).toBeInTheDocument();
    expect(screen.getByTestId('review-error-code')).toHaveTextContent('GRADE.VERSION.STALE_BASE');
    const urls = vi.mocked(backendApi.post).mock.calls.map((c) => c[0] as string);
    expect(urls.every((u) => !/publication|publish|release|verify/.test(u))).toBe(true);
  });

  it('marks a moderated version as pending, not published', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page(MODERATION_POLICY, [queueItem('MODERATED')]) as never);
    renderPanel();
    expect(await screen.findByTestId('pending-not-published-chip')).toHaveTextContent('Pending, not published');
    expect(screen.queryByRole('button', { name: /record moderation outcome/i })).not.toBeInTheDocument();
  });
});
