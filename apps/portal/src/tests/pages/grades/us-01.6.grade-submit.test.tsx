/**
 * US-01.6: a teacher submits a complete draft cohort to the configured review
 * state. A double click or replay collapses to one submission; the result is
 * shown as pending review, never as published.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-drafts';
import { GradeLifecycleEntry } from '@/components/grades/lifecycle-entry/GradeLifecycleEntry';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error" /> }));

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';

function version(over: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: 'v', assessment_id: A, learner_id: L1, version: 2, state: 'DRAFT', source: 'PORTAL',
    value: '40', value_status: 'ENTERED', max_value: '50', base_version: 1,
    supersedes_version_id: null, correction_of_version_id: null, appeal_id: null, reason: null,
    acted_by: 'u1', acted_at: '2026-11-01T00:00:00.000Z', ...over,
  };
}

function renderEntry() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GradeLifecycleEntry
        assessmentId={A}
        assessmentName="Term 1 Maths"
        maxValue="50"
        learners={[{ learnerId: L1, label: 'Ama Mensah' }]}
        latestVersions={[version()]}
        bulkAvailability={{ enabled: false, reason: 'off' }}
        onReloadScale={vi.fn()}
        onReloadCohort={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

describe('US-01.6 submit a draft for the configured next review state', () => {
  beforeEach(() => { api.get.mockReset(); api.put.mockReset(); api.post.mockReset(); });

  it('shows the submitted grade as pending review and not published', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValue({
      data: { assessment_id: A, versions: [version({ version: 3, state: 'SUBMITTED', base_version: 2 })] },
    });
    renderEntry();
    await user.click(await screen.findByRole('button', { name: 'Submit for review' }));
    expect(await screen.findByText(/submitted for review · pending, not published/)).toBeInTheDocument();
    const chip = within(screen.getByTestId(`grade-row-${L1}`)).getByTestId('grade-state-chip');
    await waitFor(() => expect(chip).toHaveTextContent('Submitted · pending review, not published'));
    expect(await screen.findByLabelText('Score for Ama Mensah')).toBeDisabled();
  });

  it('a double click sends one submission', async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    let resolve: (v: unknown) => void = () => undefined;
    api.post.mockImplementation(() => new Promise((r) => { resolve = r; }));
    renderEntry();
    const button = await screen.findByRole('button', { name: 'Submit for review' });
    await user.click(button);
    await user.dblClick(screen.getByRole('button', { name: /Submitting/ }));
    resolve({ data: { assessment_id: A, versions: [] } });
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
  });

  it('an unsaved edit blocks submission so a stale draft is never submitted', async () => {
    const user = userEvent.setup();
    renderEntry();
    const input = await screen.findByLabelText('Score for Ama Mensah');
    await user.clear(input);
    await user.type(input, '45');
    expect(screen.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
    expect(screen.getByTestId('submit-readiness')).toHaveTextContent('1 with unsaved changes');
  });

  it('a refused submission (invalid transition) exposes nothing as submitted', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue({
      response: { status: 409, data: { error: { code: 'GRADE.VERSION.INVALID_TRANSITION', message: 'x' } } },
    });
    renderEntry();
    await user.click(await screen.findByRole('button', { name: 'Submit for review' }));
    expect(await screen.findByTestId('submit-refusal')).toHaveTextContent('Nothing was submitted');
    expect(screen.queryByText(/submitted for review/)).not.toBeInTheDocument();
  });
});
