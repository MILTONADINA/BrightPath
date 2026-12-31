/**
 * US-01.11 — an authorized withdrawer withdraws a published grade with a
 * reason; the published list then shows one current state (the learner is no
 * longer listed as published), the authorized history keeps the published
 * version as evidence, and a withdrawn grade offers no further action.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
// FR-024: this user is admitted for publish, correct and withdraw.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => true }));

import type { GradeVersionView } from '@/lib/api/academic-publication/grade-publication';
import { GradeLifecycleWorkspace } from '@/components/grades/lifecycle-publication/GradeLifecycleWorkspace';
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

const withdrawn = v({
  id: '66666666-6666-4666-8666-666666666666',
  version: 5,
  state: 'WITHDRAWN',
  reason: 'Wrong paper',
});

const publishedRow = {
  learner_id: LEARNER_ID,
  assessment_id: ASSESSMENT_ID,
  grade_version_id: PUBLISHED_ID,
  version: 4,
  value: '40',
  value_status: 'ENTERED',
  max_value: '50',
  projection_version: 3,
};

function wrap(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
});

describe('US-01.11 withdraw a published grade from the current projection', () => {
  it('withdraws from history; the published list then no longer shows the learner', async () => {
    let isWithdrawn = false;
    api.get.mockImplementation(async (url: string) => {
      if (url.endsWith('/published')) {
        return {
          data: {
            items: isWithdrawn ? [] : [publishedRow],
            pagination: 'LIVE_KEYSET',
            next_cursor: null,
          },
        };
      }
      return {
        data: {
          items: isWithdrawn ? [withdrawn, v({})] : [v({})],
          pagination: 'LIVE_KEYSET',
          next_before_version: null,
        },
      };
    });
    api.post.mockImplementation(async () => {
      isWithdrawn = true;
      return { data: withdrawn };
    });

    wrap(<GradeLifecycleWorkspace assessmentId={ASSESSMENT_ID} appealStageEnabled={false} />);
    expect(await screen.findByTestId('one-current-state-banner')).toBeInTheDocument();
    const row = await screen.findByTestId(`published-row-${LEARNER_ID}`);
    await userEvent.click(within(row).getByRole('button', { name: /history/i }));

    await userEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
    await userEvent.type(screen.getByLabelText(/reason for withdrawal/i), 'Wrong paper');
    await userEvent.type(screen.getByLabelText(/withdrawal notice/i), 'Re-sit next week');
    await userEvent.click(screen.getByTestId('withdraw-submit'));
    expect(await screen.findByTestId('withdrawn-state')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    // A closing MUI dialog keeps the page aria-hidden until its exit transition
    // finishes, so page-level roles are only queryable after it leaves the tree.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    // History keeps the published version as evidence beneath the withdrawn one.
    expect(await screen.findByTestId('history-version-5')).toBeInTheDocument();
    expect(screen.getByTestId('history-version-4')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Published' }));
    await waitFor(() =>
      expect(screen.queryByTestId(`published-row-${LEARNER_ID}`)).toBeNull(),
    );
    expect(screen.getByText(/no grade on this assessment is currently published/i)).toBeInTheDocument();
  });

  it('a withdrawn current state offers no publish, correct or withdraw action', async () => {
    api.get.mockResolvedValue({
      data: { items: [withdrawn, v({})], pagination: 'LIVE_KEYSET', next_before_version: null },
    });
    wrap(<GradeHistoryPanel assessmentId={ASSESSMENT_ID} learnerId={LEARNER_ID} />);
    const current = await screen.findByTestId('grade-history-panel');
    expect(within(current).getAllByTestId('grade-state-WITHDRAWN').length).toBeGreaterThan(0);
    for (const name of ['Publish', 'Correct', 'Withdraw', 'File appeal']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(within(screen.getByTestId('history-version-5')).getByText(/Wrong paper/)).toBeInTheDocument();
  });
});
