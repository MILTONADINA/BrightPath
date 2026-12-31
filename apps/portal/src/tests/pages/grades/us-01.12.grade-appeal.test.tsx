/**
 * US-01.12 — an authorized (staff) appellant files an appeal and an
 * independent reviewer decides it, only when the school's policy has an
 * appeal stage. Without the stage the Appeals tab is absent. Filing never
 * changes the published grade; a remand carries a reason and a notice of the
 * next review path. No learner/guardian appellant surface exists.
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
import { GradeLifecycleWorkspace } from '@/components/grades/lifecycle-publication/GradeLifecycleWorkspace';
import { OUTCOME_LABEL } from '@/components/grades/lifecycle-publication/ResolveAppealForm.helpers';

const ASSESSMENT_ID = '22222222-2222-4222-8222-222222222222';
const LEARNER_ID = '33333333-3333-4333-8333-333333333333';
const PUBLISHED_ID = '11111111-1111-4111-8111-111111111111';
const APPEAL_ID = '77777777-7777-4777-8777-777777777777';

const published: GradeVersionView = {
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
};

const appeal = {
  id: APPEAL_ID,
  published_version_id: PUBLISHED_ID,
  assessment_id: ASSESSMENT_ID,
  learner_id: LEARNER_ID,
  status: 'FILED',
  deadline_at: '2026-11-20T10:00:00.000Z',
  evidence_count: 1,
  reviewer_id: null,
  decision_reason: null,
  next_review_notice: null,
  correction_version_id: null,
  filed_at: '2026-11-10T10:00:00.000Z',
  decided_at: null,
};

function wrap(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  api.get.mockImplementation(async (url: string) =>
    url.endsWith('/published')
      ? {
          data: {
            items: [
              {
                learner_id: LEARNER_ID,
                assessment_id: ASSESSMENT_ID,
                grade_version_id: PUBLISHED_ID,
                version: 4,
                value: '40',
                value_status: 'ENTERED',
                max_value: '50',
                projection_version: 3,
              },
            ],
            pagination: 'LIVE_KEYSET',
            next_cursor: null,
          },
        }
      : { data: { items: [published], pagination: 'LIVE_KEYSET', next_before_version: null } },
  );
});

async function openHistory() {
  const row = await screen.findByTestId(`published-row-${LEARNER_ID}`);
  await userEvent.click(within(row).getByRole('button', { name: /history/i }));
  await screen.findByTestId('grade-history-panel');
}

describe('US-01.12 appeal stage absent without the school policy', () => {
  it('shows no Appeals tab and no "File appeal" action', async () => {
    wrap(<GradeLifecycleWorkspace assessmentId={ASSESSMENT_ID} appealStageEnabled={false} />);
    expect(screen.queryByRole('tab', { name: 'Appeals' })).toBeNull();
    await openHistory();
    expect(await screen.findByRole('button', { name: 'Correct' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'File appeal' })).toBeNull();
  });
});

describe('US-01.12 file and resolve through an independent path', () => {
  it('staff file an appeal, then a reviewer remands it with reason and next-path notice', async () => {
    api.post.mockImplementation(async (url: string) =>
      url.endsWith('/appeals')
        ? { data: appeal }
        : {
            data: {
              ...appeal,
              status: 'REMANDED',
              reviewer_id: 'reviewer',
              decision_reason: 'Re-mark page 3',
              next_review_notice: 'Returned to the subject teacher for re-marking',
              decided_at: '2026-11-12T10:00:00.000Z',
            },
          },
    );
    wrap(<GradeLifecycleWorkspace assessmentId={ASSESSMENT_ID} appealStageEnabled />);
    expect(screen.getByRole('tab', { name: 'Appeals' })).toBeInTheDocument();
    await openHistory();
    await userEvent.click(await screen.findByRole('button', { name: 'File appeal' }));

    expect(await screen.findByTestId('appeals-panel')).toBeInTheDocument();
    expect(screen.queryByText(/guardian|learner appellant/i)).toBeNull();
    await userEvent.type(screen.getByLabelText(/grounds/i), 'Page 3 was not marked');
    await userEvent.type(screen.getByLabelText(/evidence references/i), 'doc-123');
    await userEvent.click(screen.getByTestId('appeal-submit'));
    expect(await screen.findByTestId('appeal-filed')).toHaveTextContent(APPEAL_ID);
    expect(api.post.mock.calls[0][0]).toBe(`/academic-publication/grades/${PUBLISHED_ID}/appeals`);
    expect(api.post.mock.calls[0][1].evidence_refs).toEqual(['doc-123']);

    // The filed appeal is pre-selected for decision.
    expect((screen.getByLabelText(/appeal id/i) as HTMLInputElement).value).toBe(APPEAL_ID);
    await userEvent.click(screen.getByLabelText(OUTCOME_LABEL.REMAND));
    await userEvent.type(screen.getByLabelText(/decision reason/i), 'Re-mark page 3');
    await userEvent.type(
      screen.getByLabelText(/next review path/i),
      'Returned to the subject teacher for re-marking',
    );
    await userEvent.click(screen.getByTestId('resolve-submit'));

    const decided = await screen.findByTestId('appeal-decided');
    expect(decided).toHaveTextContent(/remanded/i);
    expect(decided).toHaveTextContent(/returned to the subject teacher/i);
    const [url, body, config] = api.post.mock.calls[1];
    expect(url).toBe(`/academic-publication/grades/appeals/${APPEAL_ID}/resolution`);
    expect(body).toMatchObject({ outcome: 'REMAND', conflict_declared: false });
    expect(body.corrected_value).toBeUndefined();
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('filing an appeal does not change the published grade', async () => {
    api.post.mockResolvedValue({ data: appeal });
    wrap(<GradeLifecycleWorkspace assessmentId={ASSESSMENT_ID} appealStageEnabled />);
    await openHistory();
    await userEvent.click(await screen.findByRole('button', { name: 'File appeal' }));
    await userEvent.type(screen.getByLabelText(/grounds/i), 'Check');
    await userEvent.click(screen.getByTestId('appeal-submit'));
    await screen.findByTestId('appeal-filed');
    // Only the appeal endpoint was called: no correction, publication or withdrawal.
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][0]).toMatch(/\/appeals$/);
  });
});
