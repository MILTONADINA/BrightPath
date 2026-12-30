/**
 * BP-LEARNER-ONBOARD-001 (LB-06-F01 Path 1, list A row 50) — single-learner
 * onboarding screen. Proves: the screen is denied without the live operation;
 * a check sends mode=validate with the minimum data and no intent, and saves
 * nothing; save is offered only for the exact checked details and sends
 * mode=commit with one intent id (body and Idempotency-Key); a lost answer
 * retries under the SAME intent; a coded refusal is shown by its class.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';

const access = vi.hoisted(() => ({ projection: { status: 'loading' } as CapabilityProjection }));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => access.projection,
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
const ready = (ids: string[]): CapabilityProjection => ({ status: 'ready', admitted: emittable(ids), fetchedAtMs: Date.now() });

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LearnerOnboardPage />
    </QueryClientProvider>,
  );
}

async function fillLearner() {
  fireEvent.change(await screen.findByLabelText(/Learner number/), { target: { value: ' ADM-1 ' } });
  fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Amina' } });
  fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Otieno' } });
  fireEvent.change(screen.getByLabelText(/^Class/), { target: { value: COHORT.id } });
  fireEvent.change(screen.getByLabelText(/Start date/), { target: { value: '2027-01-11' } });
}

const httpError = (status: number | null, code?: string) =>
  Object.assign(new Error('refused'), status === null ? {} : { response: { status, data: { error: { code } } } });

describe('BP-LEARNER-ONBOARD-001 single-learner onboarding screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.projection = ready(['BP-LEARNER-ONBOARD-001']);
    http.get.mockResolvedValue({ data: { data: [COHORT], meta: { limit: 100, hasMore: false, nextCursor: null } } });
  });

  it('BP-LEARNER-ONBOARD-001 is denied, and calls nothing, when the live projection does not admit the operation', () => {
    access.projection = ready(['BP-LEARNER-ONBOARD-BATCH-001']);
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent('Adding a learner is not available to you.');
    expect(http.get).not.toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('BP-LEARNER-ONBOARD-001 checks the minimum data with mode=validate and no intent, then saves the same details once under one intent', async () => {
    http.post
      .mockResolvedValueOnce({ data: { mode: 'validate', outcome: 'VALID', learner_action: 'CREATE', learner_id: null } })
      .mockResolvedValueOnce({
        data: { mode: 'commit', outcome: 'CREATED', learner_action: 'CREATE', learner_id: 'l-1', membership: { status: 'active' } },
      });
    renderPage();
    await fillLearner();
    const save = screen.getByRole('button', { name: 'Save learner' });
    expect(save).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Check details' }));
    expect(await screen.findByText('The details passed every check. Nothing has been saved yet.')).toBeInTheDocument();
    expect(http.get).toHaveBeenCalledWith('/academic/cohorts', { params: { limit: 100 } });
    const [path, validateBody, validateConfig] = http.post.mock.calls[0];
    expect(path).toBe('/schools/org-1/learner-onboarding');
    expect(validateBody).toEqual({
      mode: 'validate', learner_number: 'ADM-1', first_name: 'Amina', middle_name: undefined, last_name: 'Otieno',
      cohort_version_id: COHORT.id, effective_from: '2027-01-11',
    });
    expect(validateConfig).toEqual({ headers: undefined });

    fireEvent.click(screen.getByRole('button', { name: 'Save learner' }));
    expect(await screen.findByText('The learner record was created.')).toBeInTheDocument();
    expect(screen.getByText(/placing this learner in a class is done through enrolment/i)).toBeInTheDocument();
    expect(screen.queryByText(/Enrolment status/)).not.toBeInTheDocument();
    const [, commitBody, commitConfig] = http.post.mock.calls[1];
    expect(commitBody).toMatchObject({ mode: 'commit', learner_number: 'ADM-1', cohort_version_id: COHORT.id });
    expect(commitBody.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(commitConfig).toEqual({ headers: { 'Idempotency-Key': commitBody.intent_id } });
    expect(http.post).toHaveBeenCalledTimes(2);
  });

  it('BP-LEARNER-ONBOARD-001 changing a checked detail withdraws the save until the new details are checked', async () => {
    http.post.mockResolvedValueOnce({ data: { mode: 'validate', outcome: 'VALID', learner_id: null } });
    renderPage();
    await fillLearner();
    fireEvent.click(screen.getByRole('button', { name: 'Check details' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save learner' })).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Odhiambo' } });
    expect(screen.getByRole('button', { name: 'Save learner' })).toBeDisabled();
  });

  it('BP-LEARNER-ONBOARD-001 a lost save answer is retried under the same intent, never a second one', async () => {
    http.post
      .mockResolvedValueOnce({ data: { mode: 'validate', outcome: 'VALID', learner_id: null } })
      .mockRejectedValueOnce(httpError(null))
      .mockResolvedValueOnce({ data: { mode: 'commit', outcome: 'REPLAYED', learner_id: 'l-1' } });
    renderPage();
    await fillLearner();
    fireEvent.click(screen.getByRole('button', { name: 'Check details' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save learner' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Save learner' }));
    expect(await screen.findByText(/we don't know if this was saved/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('This learner record was already saved from this request. Nothing was done twice.')).toBeInTheDocument();
    expect(http.post.mock.calls[2][1].intent_id).toBe(http.post.mock.calls[1][1].intent_id);
  });

  it('BP-LEARNER-ONBOARD-001 a coded refusal is shown by its class and saves nothing', async () => {
    http.post.mockRejectedValueOnce(httpError(409, 'LEARNER_ONBOARD_NUMBER_CONFLICT'));
    renderPage();
    await fillLearner();
    fireEvent.click(screen.getByRole('button', { name: 'Check details' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Learner number already used');
    expect(screen.getByRole('button', { name: 'Save learner' })).toBeDisabled();
    expect(http.post).toHaveBeenCalledTimes(1);
  });

  it('BP-LEARNER-ONBOARD-001 a refusal from the backend shows the refusal alert and keeps what was typed', async () => {
    http.post.mockRejectedValueOnce(httpError(409, 'LEARNER_ONBOARD_NUMBER_CONFLICT'));
    renderPage();
    await fillLearner();
    fireEvent.click(screen.getByRole('button', { name: 'Check details' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Learner number already used');
    expect(screen.getByLabelText(/Learner number/)).toHaveValue(' ADM-1 ');
    expect(screen.getByLabelText('First name')).toHaveValue('Amina');
    expect(screen.getByLabelText('Last name')).toHaveValue('Otieno');
    expect(screen.getByLabelText(/^Class/)).toHaveValue(COHORT.id);
    expect(screen.getByLabelText(/Start date/)).toHaveValue('2027-01-11');
  });
});
