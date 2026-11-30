/**
 * G5.2 / checklist 129 (grades): the grade draft and submit screen shows
 * "saved"/"submitted" only after the server's 2xx. A lost response or a 5xx is
 * an explicit unknown outcome that says the server may have acted, and its
 * retry reuses the same Idempotency-Key. A tab loss while a write is pending
 * never comes back as saved. Real component; only the API client is mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-drafts';
import { GradeLifecycleEntry } from '@/components/grades/lifecycle-entry/GradeLifecycleEntry';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: { title?: string }) => <div data-testid="read-error">{title}</div>,
}));

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';
const SAVED = 'Draft saved · pending, not published';
const SUBMITTED = /grade\(s\) submitted for review/;
const networkDrop = { message: 'Network Error' };
const badGateway = { response: { status: 502, data: {} } };

function version(over: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: 'v1', assessment_id: A, learner_id: L1, version: 1, state: 'DRAFT', source: 'PORTAL',
    value: '40', value_status: 'ENTERED', max_value: '50', base_version: null,
    supersedes_version_id: null, correction_of_version_id: null, appeal_id: null, reason: null,
    acted_by: 'u1', acted_at: '2026-11-01T00:00:00.000Z', ...over,
  };
}

function entry(latest: readonly GradeVersionView[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={client}>
      <GradeLifecycleEntry
        assessmentId={A}
        assessmentName="Term 1 Maths"
        maxValue="50"
        learners={[{ learnerId: L1, label: 'Ama Mensah' }]}
        latestVersions={latest}
        bulkAvailability={{ enabled: false, reason: 'off' }}
        onReloadScale={vi.fn()}
        onReloadCohort={vi.fn()}
      />
    </QueryClientProvider>
  );
}

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

const keyOf = (call: unknown[]) => (call[2] as { headers: Record<string, string> }).headers['Idempotency-Key'];
const saveButton = () => screen.getByRole('button', { name: 'Save draft for Ama Mensah' });

async function typeScore(user: ReturnType<typeof userEvent.setup>, value: string) {
  const input = await screen.findByLabelText('Score for Ama Mensah');
  await user.clear(input);
  await user.type(input, value);
}

describe('G5.2 grade draft: saved only with the server receipt', () => {
  beforeEach(() => { api.get.mockReset(); api.put.mockReset(); api.post.mockReset(); });

  it('shows no saved state while the draft PUT awaits its 2xx, then the server version', async () => {
    const user = userEvent.setup();
    const reply = deferred<{ data: GradeVersionView }>();
    api.put.mockReturnValueOnce(reply.promise);
    render(entry([]));
    await typeScore(user, '40');
    await user.click(saveButton());
    expect(await screen.findByText('Saving draft…')).toBeInTheDocument();
    expect(screen.queryByText(SAVED)).not.toBeInTheDocument();
    expect(screen.getByTestId('grade-state-chip')).not.toHaveTextContent('Draft · pending');
    await act(async () => { reply.resolve({ data: version() }); });
    expect(await screen.findByText(SAVED)).toBeInTheDocument();
    expect(screen.getByTestId('grade-state-chip')).toHaveTextContent('Draft · pending, not published');
  });

  it.each([
    ['a network drop with no response', networkDrop],
    ['a 502 from the gateway', badGateway],
  ])('%s is an unknown outcome that may have saved, and the retry reuses the key', async (_label, failure) => {
    const user = userEvent.setup();
    api.put.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: version() });
    render(entry([]));
    await typeScore(user, '40');
    await user.click(saveButton());
    expect(await screen.findByText(/Save outcome unknown: the server may have saved it/)).toBeInTheDocument();
    expect(screen.queryByText(SAVED)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Score for Ama Mensah')).toHaveValue('40');
    expect(saveButton()).toHaveTextContent('Retry save');
    await user.click(saveButton());
    expect(await screen.findByText(SAVED)).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledTimes(2);
    expect(keyOf(api.put.mock.calls[1])).toBe(keyOf(api.put.mock.calls[0]));
    expect(api.put.mock.calls[1][1].intent_id).toBe(api.put.mock.calls[0][1].intent_id);
  });

  it('a tab loss while the save is pending never comes back as saved', async () => {
    const user = userEvent.setup();
    const reply = deferred<{ data: GradeVersionView }>();
    api.put.mockReturnValueOnce(reply.promise);
    const first = render(entry([]));
    expect(screen.getByText(/unsaved entries are lost if you close this tab/)).toBeInTheDocument();
    await typeScore(user, '40');
    await user.click(saveButton());
    expect(await screen.findByText('Saving draft…')).toBeInTheDocument();
    first.unmount();
    await act(async () => { reply.resolve({ data: version() }); });
    // Reload: the page shows only what the cohort read returns (here: nothing yet).
    render(entry([]));
    const row = await screen.findByTestId(`grade-row-${L1}`);
    expect(within(row).queryByText(SAVED)).not.toBeInTheDocument();
    expect(within(row).getByLabelText('Score for Ama Mensah')).toHaveValue('');
    expect(within(row).getByTestId('grade-state-chip')).toHaveTextContent('Not entered');
  });
});

describe('G5.2 grade submit: submitted only with the server receipt', () => {
  beforeEach(() => { api.get.mockReset(); api.put.mockReset(); api.post.mockReset(); });
  const submitted = { data: { intent_id: 'x', versions: [version({ id: 'v2', version: 2, state: 'SUBMITTED' })] } };

  it('shows no submitted state while the POST awaits its 2xx', async () => {
    const user = userEvent.setup();
    const reply = deferred<typeof submitted>();
    api.post.mockReturnValueOnce(reply.promise);
    render(entry([version()]));
    await user.click(await screen.findByRole('button', { name: 'Submit for review' }));
    expect(await screen.findByRole('button', { name: 'Submitting…' })).toBeDisabled();
    expect(screen.queryByText(SUBMITTED)).not.toBeInTheDocument();
    expect(screen.getByTestId('grade-state-chip')).toHaveTextContent('Draft · pending, not published');
    await act(async () => { reply.resolve(submitted); });
    expect(await screen.findByText(SUBMITTED)).toBeInTheDocument();
  });

  it.each([
    ['a network drop with no response', networkDrop],
    ['a 502 from the gateway', badGateway],
  ])('%s is an unknown outcome that may have been received, and the retry reuses the key', async (_label, failure) => {
    const user = userEvent.setup();
    api.post.mockRejectedValueOnce(failure).mockResolvedValueOnce(submitted);
    render(entry([version()]));
    await user.click(await screen.findByRole('button', { name: 'Submit for review' }));
    expect(await screen.findByText(/Submission outcome unknown: the server may have received it/)).toBeInTheDocument();
    expect(screen.queryByText(SUBMITTED)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry submission' }));
    expect(await screen.findByText(SUBMITTED)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(keyOf(api.post.mock.calls[1])).toBe(keyOf(api.post.mock.calls[0]));
  });

  it('a tab loss while the submission is pending never comes back as submitted', async () => {
    const user = userEvent.setup();
    const reply = deferred<typeof submitted>();
    api.post.mockReturnValueOnce(reply.promise);
    const first = render(entry([version()]));
    await user.click(await screen.findByRole('button', { name: 'Submit for review' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    first.unmount();
    await act(async () => { reply.resolve(submitted); });
    render(entry([version()]));
    expect(await screen.findByRole('button', { name: 'Submit for review' })).toBeEnabled();
    expect(screen.queryByText(SUBMITTED)).not.toBeInTheDocument();
    expect(screen.getByTestId('grade-state-chip')).toHaveTextContent('Draft · pending, not published');
  });
});
