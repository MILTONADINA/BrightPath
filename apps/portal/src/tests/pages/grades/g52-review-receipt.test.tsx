/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt") for the
 * grade review, return and publish screens and the submit retry path. Same
 * three assertions as `g52-commit-receipt.test.tsx` for attendance:
 *
 * (a) nothing says approved, returned, published or submitted before the 2xx;
 * (b) a lost response or a 5xx is an unknown outcome, never a refusal or a
 *     success, and the retry sends the SAME intent id and Idempotency-Key;
 * (c) after the 2xx the parent hears about the saved record, also on the retry.
 *
 * Real components; only the API client is mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-drafts';
import type { GradeVersionView as PublicationVersion } from '@/lib/api/academic-publication/grade-publication';
import { GradeLifecycleEntry } from '@/components/grades/lifecycle-entry/GradeLifecycleEntry';
import { GradeLifecycleReviewPanel } from '@/components/grades/lifecycle-review/GradeLifecycleReviewPanel';
import { GradeHistoryPanel } from '@/components/grades/lifecycle-publication/GradeHistoryPanel';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
// FR-024: this user is admitted for publish, correct and withdraw.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => true }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: { title?: string }) => <div data-testid="read-error">{title}</div>,
}));

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';
const V1 = '5a5a5a5a-1111-4111-8111-111111111111';

const networkDrop = () => ({ isAxiosError: true, message: 'Network Error' });
const serverError = () => ({
  isAxiosError: true,
  message: 'bad gateway',
  response: { status: 502, data: { error: { code: 'RELEASE.AUTHORITY.UNAVAILABLE', message: 'x' } } },
});

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

const keyOf = (call: unknown[]) => (call[2] as { headers: Record<string, string> }).headers['Idempotency-Key'];
const intentOf = (call: unknown[]) => (call[1] as { intent_id: string }).intent_id;

function reviewQueueItem(state: string) {
  return {
    learner_name: 'Esi Asante',
    actor_is_preparer: false,
    reviews: [],
    version: {
      id: V1, assessment_id: A, learner_id: L1, version: 2, state, source: 'PORTAL',
      value: '9.0000', value_status: 'ENTERED', max_value: '10.0000', base_version: 1,
      supersedes_version_id: null, correction_of_version_id: null, appeal_id: null,
      reason: null, acted_by: 'teacher-2', acted_at: '2026-11-01T08:00:00.000Z',
    },
  };
}
const queuePage = (policy: { id: string; version: number; moderation_required: boolean }, state: string) =>
  ({ data: { policy, items: [reviewQueueItem(state)], pagination: 'LIVE_KEYSET', next_cursor: null } });

function renderReview() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <GradeLifecycleReviewPanel assessmentId={A} />
    </QueryClientProvider>,
  );
}

describe('G5.2 grade approve and reject: recorded only with the server receipt', () => {
  beforeEach(() => { api.get.mockReset(); api.put.mockReset(); api.post.mockReset(); });
  const approvalPolicy = { id: 'p1', version: 1, moderation_required: false };

  async function prepareApproval(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByLabelText(/I have no conflict of interest/i));
    await user.type(screen.getByLabelText(/Reason/i), 'Verified');
  }

  it('shows no decision while the approval awaits its 2xx, then reloads the queue', async () => {
    const user = userEvent.setup();
    const reply = deferred<{ data: unknown }>();
    api.get.mockResolvedValue(queuePage(approvalPolicy, 'SUBMITTED'));
    api.post.mockReturnValueOnce(reply.promise);
    renderReview();
    await prepareApproval(user);
    await user.click(screen.getByRole('button', { name: /approve/i }));

    expect(await screen.findByRole('button', { name: 'Approving…' })).toBeDisabled();
    expect(screen.queryByTestId('review-error')).toBeNull();
    expect(api.get).toHaveBeenCalledTimes(1);
    await act(async () => { reply.resolve({ data: { id: V1, state: 'APPROVED' } }); });
    await waitFor(() => expect(api.get.mock.calls.length).toBeGreaterThanOrEqual(2));
    expect(screen.queryByTestId('review-error')).toBeNull();
  });

  it.each([
    ['a network drop with no response', networkDrop],
    ['a 5xx answer', serverError],
  ])('%s is an outcome-unknown state, never a refusal, and the retry reuses the intent', async (_label, failure) => {
    const user = userEvent.setup();
    api.get.mockResolvedValue(queuePage(approvalPolicy, 'SUBMITTED'));
    api.post.mockRejectedValueOnce(failure()).mockResolvedValueOnce({ data: { id: V1, state: 'APPROVED' } });
    renderReview();
    await prepareApproval(user);
    const approve = screen.getByRole('button', { name: /approve/i });
    await user.click(approve);

    expect(await screen.findByText('Outcome unknown')).toBeInTheDocument();
    expect(screen.queryByText('The decision was refused')).toBeNull();
    expect(screen.queryByText(/Nothing was published/)).toBeNull();
    await user.click(approve);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(intentOf(api.post.mock.calls[1])).toBe(intentOf(api.post.mock.calls[0]));
    expect(keyOf(api.post.mock.calls[1])).toBe(keyOf(api.post.mock.calls[0]));
    await waitFor(() => expect(api.get.mock.calls.length).toBeGreaterThanOrEqual(2));
    expect(screen.queryByTestId('review-error')).toBeNull();
  });
});

describe('G5.2 grade return for revision (moderation): recorded only with the server receipt', () => {
  beforeEach(() => { api.get.mockReset(); api.put.mockReset(); api.post.mockReset(); });
  const moderationPolicy = { id: 'p1', version: 3, moderation_required: true };

  async function prepareRevision(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByLabelText(/I have no conflict of interest/i));
    await user.click(screen.getByLabelText(/^Request revision/i));
  }

  it('shows no recorded state while pending, then reloads the queue on the 2xx', async () => {
    const user = userEvent.setup();
    const reply = deferred<{ data: unknown }>();
    api.get.mockResolvedValue(queuePage(moderationPolicy, 'SUBMITTED'));
    api.post.mockReturnValueOnce(reply.promise);
    renderReview();
    await prepareRevision(user);
    await user.click(screen.getByRole('button', { name: 'Record moderation outcome' }));

    expect(await screen.findByRole('button', { name: 'Recording…' })).toBeDisabled();
    expect(api.get).toHaveBeenCalledTimes(1);
    await act(async () => { reply.resolve({ data: { id: V1, state: 'REVISION_REQUESTED' } }); });
    await waitFor(() => expect(api.get.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it('a lost response is outcome-unknown and the retry reuses the same intent', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue(queuePage(moderationPolicy, 'SUBMITTED'));
    api.post.mockRejectedValueOnce(networkDrop()).mockResolvedValueOnce({ data: { id: V1, state: 'MODERATED' } });
    renderReview();
    await prepareRevision(user);
    const record = screen.getByRole('button', { name: 'Record moderation outcome' });
    await user.click(record);

    expect(await screen.findByText('Outcome unknown')).toBeInTheDocument();
    expect(screen.queryByText('The decision was refused')).toBeNull();
    await user.click(record);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(intentOf(api.post.mock.calls[1])).toBe(intentOf(api.post.mock.calls[0]));
    await waitFor(() => expect(api.get.mock.calls.length).toBeGreaterThanOrEqual(2));
  });
});

describe('G5.2 grade publish: published only with the server receipt', () => {
  beforeEach(() => { api.get.mockReset(); api.put.mockReset(); api.post.mockReset(); });
  const ASSESSMENT = A;
  const LEARNER = L1;

  function approved(over: Partial<PublicationVersion> = {}): PublicationVersion {
    return {
      id: V1, assessment_id: ASSESSMENT, learner_id: LEARNER, version: 3, state: 'APPROVED',
      source: 'REVIEW', value: '42', value_status: 'ENTERED', max_value: '50', base_version: 2,
      supersedes_version_id: null, correction_of_version_id: null, appeal_id: null, reason: null,
      acted_by: 'actor', acted_at: '2026-11-01T10:00:00.000Z', ...over,
    } as PublicationVersion;
  }
  const historyPage = (items: PublicationVersion[]) =>
    ({ data: { items, pagination: 'LIVE_KEYSET', next_before_version: null } });

  function renderHistory(onLifecycleChange: () => void) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <GradeHistoryPanel assessmentId={ASSESSMENT} learnerId={LEARNER} onLifecycleChange={onLifecycleChange} />
      </QueryClientProvider>,
    );
  }

  async function openPublish(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Publish' }));
  }

  it('shows no published state while the publication awaits its 2xx, then refreshes', async () => {
    const user = userEvent.setup();
    const reply = deferred<{ data: PublicationVersion }>();
    const published = approved({ id: '44444444-4444-4444-8444-444444444444', version: 4, state: 'PUBLISHED' });
    api.get.mockResolvedValueOnce(historyPage([approved()])).mockResolvedValue(historyPage([published]));
    api.post.mockReturnValueOnce(reply.promise);
    const onLifecycleChange = vi.fn();
    renderHistory(onLifecycleChange);
    await openPublish(user);
    await user.click(screen.getByTestId('publish-confirm'));

    expect(screen.getByTestId('publish-confirm')).toBeDisabled();
    expect(screen.queryByTestId('history-version-4')).toBeNull();
    expect(onLifecycleChange).not.toHaveBeenCalled();
    await act(async () => { reply.resolve({ data: published }); });
    expect(await screen.findByTestId('history-version-4')).toBeInTheDocument();
    expect(onLifecycleChange).toHaveBeenCalled();
  });

  it.each([
    ['a lost response', networkDrop],
    ['a 5xx answer', serverError],
  ])('%s is outcome-unknown, never published, and the retry tells the parent', async (_label, failure) => {
    const user = userEvent.setup();
    api.get.mockResolvedValue(historyPage([approved()]));
    api.post
      .mockRejectedValueOnce(failure())
      .mockResolvedValueOnce({ data: approved({ version: 4, state: 'PUBLISHED' }) });
    const onLifecycleChange = vi.fn();
    renderHistory(onLifecycleChange);
    await openPublish(user);
    await user.click(screen.getByTestId('publish-confirm'));

    expect(await screen.findByTestId('lifecycle-error-indeterminate')).toBeInTheDocument();
    expect(screen.queryByTestId('history-version-4')).toBeNull();
    expect(onLifecycleChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /retry publish/i }));
    await waitFor(() => expect(onLifecycleChange).toHaveBeenCalled());
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(intentOf(api.post.mock.calls[1])).toBe(intentOf(api.post.mock.calls[0]));
    expect(keyOf(api.post.mock.calls[1])).toBe(keyOf(api.post.mock.calls[0]));
  });
});

describe('G5.2 grade submit retry: the parent learns of the submitted record', () => {
  beforeEach(() => { api.get.mockReset(); api.put.mockReset(); api.post.mockReset(); });

  const draft = (over: Partial<GradeVersionView> = {}): GradeVersionView => ({
    id: 'v1', assessment_id: A, learner_id: L1, version: 1, state: 'DRAFT', source: 'PORTAL',
    value: '40', value_status: 'ENTERED', max_value: '50', base_version: null,
    supersedes_version_id: null, correction_of_version_id: null, appeal_id: null, reason: null,
    acted_by: 'u1', acted_at: '2026-11-01T00:00:00.000Z', ...over,
  });

  it('after a lost submit and a retry the grade state shows submitted, not a draft', async () => {
    const user = userEvent.setup();
    const submitted = { data: { intent_id: 'x', versions: [draft({ id: 'v2', version: 2, state: 'SUBMITTED' })] } };
    api.post.mockRejectedValueOnce(networkDrop()).mockResolvedValueOnce(submitted);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <GradeLifecycleEntry
          assessmentId={A}
          assessmentName="Term 1 Maths"
          maxValue="50"
          learners={[{ learnerId: L1, label: 'Ama Mensah' }]}
          latestVersions={[draft()]}
          bulkAvailability={{ enabled: false, reason: 'off' }}
          onReloadScale={vi.fn()}
          onReloadCohort={vi.fn()}
        />
      </QueryClientProvider>,
    );
    await user.click(await screen.findByRole('button', { name: 'Submit for review' }));
    expect(await screen.findByText(/Submission outcome unknown/)).toBeInTheDocument();
    expect(screen.getByTestId('grade-state-chip')).toHaveTextContent('Draft · pending, not published');
    await user.click(screen.getByRole('button', { name: 'Retry submission' }));

    await waitFor(() =>
      expect(screen.getByTestId('grade-state-chip')).toHaveTextContent('Submitted · pending review, not published'),
    );
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(keyOf(api.post.mock.calls[1])).toBe(keyOf(api.post.mock.calls[0]));
    expect(screen.getByText(/grade\(s\) submitted for review/)).toBeInTheDocument();
  });
});
