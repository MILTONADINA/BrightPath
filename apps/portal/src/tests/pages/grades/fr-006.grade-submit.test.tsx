/**
 * FR-006 (BP-GRADE-SUBMIT-001): portal half of submitting a complete cohort of
 * drafts with compare-and-set base versions; stale and incomplete submissions
 * are refused and nothing is shown as submitted or published.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-drafts';
import { GradeLifecycleEntry } from '@/components/grades/lifecycle-entry/GradeLifecycleEntry';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error" /> }));

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';
const L2 = '33333333-3333-4333-8333-333333333333';

function version(learner: string, over: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: `v-${learner}`, assessment_id: A, learner_id: learner, version: 2, state: 'DRAFT', source: 'PORTAL',
    value: '40', value_status: 'ENTERED', max_value: '50', base_version: 1,
    supersedes_version_id: null, correction_of_version_id: null, appeal_id: null, reason: null,
    acted_by: 'u1', acted_at: '2026-11-01T00:00:00.000Z', ...over,
  };
}

function renderEntry(latest: Record<string, GradeVersionView | null>) {
  api.get.mockImplementation(() =>
    Promise.resolve({ data: { assessment_id: A, max_value: '50', learners: [], latest_versions: [], truncated: false } }),
  );
  const onReloadCohort = () => {
    void api.get(`/academic-publication/grades/drafts/${A}/cohort`);
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GradeLifecycleEntry
        assessmentId={A}
        assessmentName="Term 1 Maths"
        maxValue="50"
        learners={[{ learnerId: L1, label: 'Ama Mensah' }, { learnerId: L2, label: 'Kofi Boateng' }]}
        latestVersions={Object.values(latest).filter((v): v is GradeVersionView => v !== null)}
        bulkAvailability={{ enabled: false, reason: 'off' }}
        onReloadScale={vi.fn()}
        onReloadCohort={onReloadCohort}
      />
    </QueryClientProvider>,
  );
}

const refusal = (status: number, code: string, details: Record<string, unknown> = {}) => ({
  response: { status, data: { error: { code, message: 'x', details } } },
});

describe('FR-006 grade submission (portal)', () => {
  beforeEach(() => { api.get.mockReset(); api.put.mockReset(); api.post.mockReset(); });

  it('sends only learner ids and exact base versions with the intent as Idempotency-Key', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValue({ data: { assessment_id: A, versions: [] } });
    renderEntry({ [L1]: version(L1), [L2]: version(L2, { version: 5 }) });
    await user.click(await screen.findByRole('button', { name: 'Submit for review' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe('/academic-publication/grades/submissions');
    expect(body).toEqual({
      intent_id: expect.any(String),
      assessment_id: A,
      base_versions: [{ learner_id: L1, version: 2 }, { learner_id: L2, version: 5 }],
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(JSON.stringify(body)).not.toMatch(/value|total|state|published/);
  });

  it('cannot submit while a learner is not entered', async () => {
    renderEntry({ [L1]: version(L1), [L2]: null });
    const button = await screen.findByRole('button', { name: 'Submit for review' });
    expect(button).toBeDisabled();
    expect(screen.getByTestId('submit-readiness')).toHaveTextContent('1 not entered');
  });

  it('shows the server incomplete refusal and submits nothing', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue(refusal(422, 'GRADE.SUBMISSION.INCOMPLETE', { missing_count: 1, unexpected_count: 0 }));
    renderEntry({ [L1]: version(L1), [L2]: version(L2) });
    await user.click(await screen.findByRole('button', { name: 'Submit for review' }));
    expect(await screen.findByTestId('submit-refusal')).toHaveTextContent('1 roster learner(s) are missing');
    expect(screen.getByTestId('submit-refusal')).toHaveTextContent('Nothing was submitted');
  });

  it('on a stale base reloads the current versions and keeps both', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue(refusal(409, 'GRADE.VERSION.STALE_BASE', { learner_id: L2, current_version: 6 }));
    renderEntry({ [L1]: version(L1), [L2]: version(L2) });
    const submit = await screen.findByRole('button', { name: 'Submit for review' });
    const readsBefore = api.get.mock.calls.length;
    await user.click(submit);
    expect(await screen.findByTestId('submit-refusal')).toHaveTextContent("Kofi Boateng's grade changed");
    expect(screen.getByTestId('submit-refusal')).toHaveTextContent('Both versions are kept');
    await waitFor(() => expect(api.get.mock.calls.length).toBeGreaterThan(readsBefore));
  });

  it('reuses the intent when retrying after an unknown outcome', async () => {
    const user = userEvent.setup();
    api.post
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({ data: { assessment_id: A, versions: [] } });
    renderEntry({ [L1]: version(L1), [L2]: version(L2) });
    await user.click(await screen.findByRole('button', { name: 'Submit for review' }));
    await user.click(await screen.findByRole('button', { name: 'Retry submission' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
  });

  it('blocks submission when the assignment changed', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue(refusal(403, 'GRADE.ASSIGNMENT.REQUIRED'));
    renderEntry({ [L1]: version(L1), [L2]: version(L2) });
    await user.click(await screen.findByRole('button', { name: 'Submit for review' }));
    expect(await screen.findByTestId('assignment-changed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
  });
});
