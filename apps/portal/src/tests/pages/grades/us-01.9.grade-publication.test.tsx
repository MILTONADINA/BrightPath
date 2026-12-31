/**
 * US-01.9 — an authorized publisher publishes one approved grade version to
 * the school's authorized staff; unpublished values never reach the published
 * list, no rank/position column exists, and an indeterminate attempt is
 * retried with the SAME intent (never a second publication).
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
import {
  PublishedGradesTable,
} from '@/components/grades/lifecycle-publication/PublishedGradesTable';
import { PUBLISHED_COLUMNS } from '@/components/grades/lifecycle-publication/PublishedGradesTable.helpers';

const ASSESSMENT_ID = '22222222-2222-4222-8222-222222222222';
const LEARNER_ID = '33333333-3333-4333-8333-333333333333';

function version(overrides: Partial<GradeVersionView>): GradeVersionView {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    assessment_id: ASSESSMENT_ID,
    learner_id: LEARNER_ID,
    version: 3,
    state: 'APPROVED',
    source: 'REVIEW',
    value: '42',
    value_status: 'ENTERED',
    max_value: '50',
    base_version: 2,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: null,
    acted_by: 'actor',
    acted_at: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

function wrap(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

function historyPage(items: GradeVersionView[]) {
  return { data: { items, pagination: 'LIVE_KEYSET', next_before_version: null } };
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
});

describe('US-01.9 publish an approved grade to authorized staff', () => {
  it('publishes the approved current version from history and refreshes to PUBLISHED', async () => {
    const approved = version({});
    const published = version({ id: '44444444-4444-4444-8444-444444444444', version: 4, state: 'PUBLISHED' });
    api.get
      .mockResolvedValueOnce(historyPage([approved]))
      .mockResolvedValue(historyPage([published, approved]));
    api.post.mockResolvedValue({ data: published });
    const onLifecycleChange = vi.fn();

    wrap(
      <GradeHistoryPanel
        assessmentId={ASSESSMENT_ID}
        learnerId={LEARNER_ID}
        onLifecycleChange={onLifecycleChange}
      />,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    await userEvent.click(screen.getByTestId('publish-confirm'));

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][0]).toBe(
      `/academic-publication/grades/${approved.id}/publication`,
    );
    expect(await screen.findByTestId('history-version-4')).toBeInTheDocument();
    expect(onLifecycleChange).toHaveBeenCalled();
  });

  it('retries an indeterminate publication with the same intent id', async () => {
    api.get.mockResolvedValue(historyPage([version({})]));
    api.post
      .mockRejectedValueOnce(Object.assign(new Error('Network Error'), { isAxiosError: true }))
      .mockResolvedValueOnce({ data: version({ version: 4, state: 'PUBLISHED' }) });

    wrap(<GradeHistoryPanel assessmentId={ASSESSMENT_ID} learnerId={LEARNER_ID} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    await userEvent.click(screen.getByTestId('publish-confirm'));
    expect(await screen.findByTestId('lifecycle-error-indeterminate')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /retry publish/i }));

    expect(api.post).toHaveBeenCalledTimes(2);
    const first = api.post.mock.calls[0][1].intent_id;
    const second = api.post.mock.calls[1][1].intent_id;
    expect(second).toBe(first);
    expect(api.post.mock.calls[1][2].headers['Idempotency-Key']).toBe(first);
  });

  it('shows draft, rejected and withdrawn versions only as history with no publish action', async () => {
    api.get.mockResolvedValue(historyPage([version({ state: 'REJECTED', version: 2 })]));
    wrap(<GradeHistoryPanel assessmentId={ASSESSMENT_ID} learnerId={LEARNER_ID} />);
    expect(await screen.findByTestId('history-version-2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  });
});

describe('US-01.9 published list exposes no unpublished value and no rank', () => {
  it('renders only allowlisted columns even if the server sent extra keys', async () => {
    api.get.mockResolvedValue({
      data: {
        items: [
          {
            learner_id: LEARNER_ID,
            assessment_id: ASSESSMENT_ID,
            grade_version_id: 'v',
            version: 4,
            value: '42',
            value_status: 'ENTERED',
            max_value: '50',
            projection_version: 7,
            rank: 1,
            class_position: 1,
          },
        ],
        pagination: 'LIVE_KEYSET',
        next_cursor: null,
      },
    });
    wrap(<PublishedGradesTable assessmentId={ASSESSMENT_ID} onOpenHistory={vi.fn()} />);
    const table = await screen.findByRole('table', { name: /current published grades/i });
    const headers = within(table).getAllByRole('columnheader').map((h) => h.textContent);
    expect(headers).toEqual([...PUBLISHED_COLUMNS]);
    expect(within(table).queryByText(/rank|position/i)).toBeNull();
    expect(screen.getByTestId('one-current-state-banner')).toBeInTheDocument();
  });

  it('shows an unentered published value as "Not entered", never zero', async () => {
    api.get.mockResolvedValue({
      data: {
        items: [
          {
            learner_id: LEARNER_ID,
            assessment_id: ASSESSMENT_ID,
            grade_version_id: 'v',
            version: 1,
            value: null,
            value_status: 'NOT_ENTERED',
            max_value: '50',
            projection_version: 1,
          },
        ],
        pagination: 'LIVE_KEYSET',
        next_cursor: null,
      },
    });
    wrap(<PublishedGradesTable assessmentId={ASSESSMENT_ID} onOpenHistory={vi.fn()} />);
    expect(await screen.findByText('Not entered')).toBeInTheDocument();
    expect(screen.queryByText(/^0( \/ 50)?$/)).toBeNull();
  });
});
