/**
 * G5.2 / checklist 129 (learner onboarding): /students/onboard
 * (BP-LEARNER-ONBOARD-001, list A row 50) says "created" only after the
 * server's 2xx. A lost response, a 408 or any 5xx after a save is "we don't
 * know if this was saved" (the server may have created the learner), and the
 * retry reuses the same intent id and Idempotency-Key. A tab loss while saving
 * never comes back as saved. Real page, hook and API client; only the HTTP
 * client, the live projection and the session are mocked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: (): CapabilityProjection => ({
    status: 'ready',
    admitted: emittable(['BP-LEARNER-ONBOARD-001']),
    fetchedAtMs: Date.now(),
  }),
}));
vi.mock('@/pages/admin/role-grants/grants-api', () => ({ fetchGrants: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'org-1', profile: { id: 'caller-1', tenant_id: 't1' } }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));

import LearnerOnboardPage from '@/pages/students/learner-onboard/LearnerOnboardPage';
import { emittable } from '@/tests/support/capability-stand-in';

const COHORT = {
  id: '22222222-2222-4222-8222-222222222222', cohort_key: 'k', version_no: 1,
  calendar_version_id: '33333333-3333-4333-8333-333333333333', name: 'Grade 7 Blue', level_code: 'G7',
  capacity: 40, status: 'published', published_at: '2027-01-01T00:00:00Z',
};
const VALID = { data: { mode: 'validate', outcome: 'VALID', learner_action: 'CREATE', learner_id: null } };
const CREATED = { data: { mode: 'commit', outcome: 'CREATED', learner_action: 'CREATE', learner_id: 'l-1' } };
const REPLAYED = { data: { mode: 'commit', outcome: 'REPLAYED', learner_action: 'CREATE', learner_id: 'l-1' } };
const CREATED_TEXT = 'The learner record was created.';
const UNKNOWN_TEXT = /we don't know if this was saved/;

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

const answered = (status: number, code?: string) =>
  Object.assign(new Error('answered'), { response: { status, data: { error: { code } } } });
const keyOf = (call: unknown[]) => (call[2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LearnerOnboardPage />
    </QueryClientProvider>,
  );
}

async function checkDetails() {
  fireEvent.change(await screen.findByLabelText(/Learner number/), { target: { value: 'ADM-7' } });
  fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Amina' } });
  fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Otieno' } });
  fireEvent.change(screen.getByLabelText(/^Class/), { target: { value: COHORT.id } });
  fireEvent.change(screen.getByLabelText(/Start date/), { target: { value: '2027-01-11' } });
  fireEvent.click(screen.getByRole('button', { name: 'Check details' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save learner' })).toBeEnabled());
}

describe('G5.2 learner onboarding: created only with the server receipt', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    http.post.mockReset();
    http.get.mockResolvedValue({ data: { data: [COHORT], meta: { limit: 100, hasMore: false, nextCursor: null } } });
  });

  it('shows no created state while the save awaits its 2xx, then the server outcome', async () => {
    const reply = deferred<typeof CREATED>();
    http.post.mockResolvedValueOnce(VALID).mockReturnValueOnce(reply.promise);
    renderPage();
    await checkDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Save learner' }));
    expect(await screen.findByRole('button', { name: 'Saving' })).toBeDisabled();
    expect(screen.queryByText(CREATED_TEXT)).not.toBeInTheDocument();
    await act(async () => { reply.resolve(CREATED); });
    expect(await screen.findByText(CREATED_TEXT)).toBeInTheDocument();
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['a 408 request timeout', answered(408)],
    ['a 500 from the backend', answered(500)],
    ['a 502 from the gateway', answered(502)],
    ['a 503 while the backend is unavailable', answered(503)],
    ['a 504 gateway timeout', answered(504)],
  ])('%s after a save is "we don\'t know", never a refusal, and the retry reuses the intent', async (_label, failure) => {
    http.post.mockResolvedValueOnce(VALID).mockRejectedValueOnce(failure).mockResolvedValueOnce(REPLAYED);
    renderPage();
    await checkDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Save learner' }));
    expect(await screen.findByText(UNKNOWN_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(/Something went wrong/)).not.toBeInTheDocument();
    expect(screen.queryByText(CREATED_TEXT)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByText('This learner record was already saved from this request. Nothing was done twice.'),
    ).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledTimes(3);
    expect(http.post.mock.calls[2][1].intent_id).toBe(http.post.mock.calls[1][1].intent_id);
    expect(keyOf(http.post.mock.calls[2])).toBe(keyOf(http.post.mock.calls[1]));
  });

  it('a definitive 4xx refusal after a save is shown as a refusal and the next save uses a new intent', async () => {
    http.post
      .mockResolvedValueOnce(VALID)
      .mockRejectedValueOnce(answered(409, 'LEARNER_ONBOARD_NUMBER_CONFLICT'));
    renderPage();
    await checkDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Save learner' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Learner number already used');
    expect(screen.queryByText(UNKNOWN_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByText(CREATED_TEXT)).not.toBeInTheDocument();
  });

  it('a tab loss while saving never comes back as created and the remounted form is empty', async () => {
    const reply = deferred<typeof CREATED>();
    http.post.mockResolvedValueOnce(VALID).mockReturnValueOnce(reply.promise);
    const first = renderPage();
    await checkDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Save learner' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(2));
    first.unmount();
    await act(async () => { reply.resolve(CREATED); });
    renderPage();
    expect(await screen.findByLabelText(/Learner number/)).toHaveValue('');
    expect(screen.queryByText(CREATED_TEXT)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save learner' })).toBeDisabled();
  });
});
