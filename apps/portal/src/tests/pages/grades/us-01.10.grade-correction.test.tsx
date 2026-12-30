/**
 * US-01.10 — an authorized corrector appends a reasoned correction that
 * supersedes a published value without erasing it: the prior published
 * version stays in the authorized history, linked to the new version, and
 * re-publication follows the approval path (the new version is not shown as
 * published).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
// FR-024: this user is admitted for publish, correct and withdraw.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => true }));

import type { GradeVersionView } from '@/lib/api/academic-publication/grade-publication';
import { GradeHistoryPanel } from '@/components/grades/lifecycle-publication/GradeHistoryPanel';

const ASSESSMENT_ID = '22222222-2222-4222-8222-222222222222';
const LEARNER_ID = '33333333-3333-4333-8333-333333333333';
const PUBLISHED_ID = '11111111-1111-4111-8111-111111111111';

function v(overrides: Partial<GradeVersionView>): GradeVersionView {
  return {
    id: PUBLISHED_ID,
    assessment_id: ASSESSMENT_ID,
    learner_id: LEARNER_ID,
    version: 4,
    state: 'PUBLISHED',
    source: 'REVIEW',
    value: '40',
    value_status: 'ENTERED',
    max_value: '50',
    base_version: 3,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: null,
    acted_by: 'actor',
    acted_at: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

const page = (items: GradeVersionView[]) => ({
  data: { items, pagination: 'LIVE_KEYSET', next_before_version: null },
});

function wrap(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
});

describe('US-01.10 correct a published grade by appending a reasoned version', () => {
  it('appends a linked correction and keeps the prior published value as history', async () => {
    const original = v({});
    const correction = v({
      id: '55555555-5555-4555-8555-555555555555',
      version: 5,
      state: 'SUBMITTED',
      source: 'CORRECTION',
      value: '45',
      base_version: 4,
      correction_of_version_id: PUBLISHED_ID,
      reason: 'Marking slip',
    });
    api.get.mockResolvedValueOnce(page([original])).mockResolvedValue(page([correction, original]));
    api.post.mockResolvedValue({ data: correction });

    wrap(<GradeHistoryPanel assessmentId={ASSESSMENT_ID} learnerId={LEARNER_ID} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Correct' }));
    await userEvent.type(screen.getByLabelText(/corrected value/i), '45');
    await userEvent.type(screen.getByLabelText(/reason for correction/i), 'Marking slip');
    await userEvent.click(screen.getByTestId('correction-submit'));

    expect(await screen.findByTestId('correction-appended')).toBeInTheDocument();
    const [url, body] = api.post.mock.calls[0];
    expect(url).toBe(`/academic-publication/grades/${PUBLISHED_ID}/corrections`);
    expect(body).toMatchObject({ value: '45', reason: 'Marking slip' });

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    const newer = await screen.findByTestId('history-version-5');
    expect(within(newer).getByText(/correction of a published version/i)).toBeInTheDocument();
    expect(within(newer).getByText(/Marking slip/)).toBeInTheDocument();
    const prior = screen.getByTestId('history-version-4');
    expect(within(prior).getByText('40 / 50')).toBeInTheDocument();
    // The correction follows the approval path: it is not the published state.
    expect(within(newer).getByTestId('grade-state-SUBMITTED')).toBeInTheDocument();
  });

  it('a concurrent correction is refused as stale and nothing is overwritten', async () => {
    api.get.mockResolvedValue(page([v({})]));
    api.post.mockRejectedValue(
      Object.assign(new Error('stale'), {
        isAxiosError: true,
        response: { status: 409, data: { error: { code: 'GRADE.VERSION.STALE_BASE', message: 'm' } } },
      }),
    );
    wrap(<GradeHistoryPanel assessmentId={ASSESSMENT_ID} learnerId={LEARNER_ID} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Correct' }));
    await userEvent.type(screen.getByLabelText(/corrected value/i), '45');
    await userEvent.type(screen.getByLabelText(/reason for correction/i), 'Second corrector');
    await userEvent.click(screen.getByTestId('correction-submit'));
    expect(await screen.findByTestId('lifecycle-error-stale')).toBeInTheDocument();
    expect(screen.queryByTestId('correction-appended')).toBeNull();
    // History reload was requested (initial load + refresh).
    expect(api.get.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('offers no correction once the current state is not published', async () => {
    api.get.mockResolvedValue(page([v({ version: 5, state: 'SUBMITTED', source: 'CORRECTION' }), v({})]));
    wrap(<GradeHistoryPanel assessmentId={ASSESSMENT_ID} learnerId={LEARNER_ID} />);
    expect(await screen.findByTestId('history-version-5')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Correct' })).toBeNull();
  });
});
