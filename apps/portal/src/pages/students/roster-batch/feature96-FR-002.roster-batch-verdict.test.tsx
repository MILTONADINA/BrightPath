/**
 * Feature 96 FR-002 (BP-BLUEPRINT-0472-001) — the batch is reported as
 * committed only when every item committed; otherwise a completed-with-
 * failures warning states the counts and no success banner appears.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { learnerBatchOutcomeOf, type LearnerBatchSummary } from '@/lib/api/learner-batches';
import { RosterBatchStatus } from './RosterBatchStatus';
import type { RosterBatchFlow } from './useRosterBatchFlow';
import { formatRosterBatchString, type RosterBatchT } from './roster-batch.strings';

const t: RosterBatchT = (key, vars) => formatRosterBatchString(key, vars);

function summary(state: LearnerBatchSummary['state'], counts: Partial<LearnerBatchSummary['counts']>, total = 1500): LearnerBatchSummary {
  return {
    batch_id: 'b', intent_id: 'i', organization_id: 'o', academic_year_id: 'y', state, total_items: total,
    next_item_index: total,
    counts: { pending: 0, committed: 0, rejected: 0, conflicted: 0, indeterminate: 0, skipped_duplicate: 0, ...counts },
    contract_version: 1,
  };
}

function flowWith(s: LearnerBatchSummary): RosterBatchFlow {
  return {
    phase: 'idle', summary: s, error: null, denied: false, resumeOffered: false, submittedRows: [],
    validate: vi.fn(), commit: vi.fn(), cancel: vi.fn(), refresh: vi.fn(), startNew: vi.fn(),
  };
}

describe('feature96 FR-002 batch verdict', () => {
  it('never verdicts committed while any item failed, even if the state says committed', () => {
    expect(learnerBatchOutcomeOf(summary('completed_with_failures', { committed: 1496, rejected: 4 })).verdict).toBe('completed_with_failures');
    const lying = learnerBatchOutcomeOf(summary('committed', { committed: 1496, conflicted: 4 }));
    expect(lying.verdict).toBe('completed_with_failures');
    expect(lying.fullyCommitted).toBe(false);
    expect(learnerBatchOutcomeOf(summary('committed', { committed: 1500 })).fullyCommitted).toBe(true);
    expect(learnerBatchOutcomeOf(summary('committed', { committed: 0 }, 0)).fullyCommitted).toBe(false);
  });

  it('shows the counts warning and no success banner for a partial batch', () => {
    render(<RosterBatchStatus flow={flowWith(summary('completed_with_failures', { committed: 1496, rejected: 3, indeterminate: 1 }))} online t={t} onCancelRequest={vi.fn()} />);
    expect(screen.getByText('1,496 saved, 4 need attention')).toBeInTheDocument();
    expect(screen.getByText('4 learners were not saved. Fix them and add them again; the other 1,496 are safe.')).toBeInTheDocument();
    expect(screen.queryByText(/learners were saved\.$/)).toBeNull();
  });

  it.each([
    [1, 3, '1 saved, 3 need attention', '3 learners were not saved. Fix them and add them again; the other 1 is safe.'],
    [3, 1, '3 saved, 1 needs attention', '1 learner was not saved. Fix them and add them again; the other 3 are safe.'],
    [0, 1, '0 saved, 1 needs attention', '1 learner was not saved. Fix them and add them again; the other 0 are safe.'],
  ])('agrees independently for %i saved and %i rejected', (saved, rejected, title, body) => {
    render(<RosterBatchStatus flow={flowWith(summary('completed_with_failures', { committed: saved, rejected }, saved + rejected))} online t={t} onCancelRequest={vi.fn()} />);
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(body)).toBeInTheDocument();
  });

  it('shows success only when every learner committed', () => {
    render(<RosterBatchStatus flow={flowWith(summary('committed', { committed: 1500 }))} online t={t} onCancelRequest={vi.fn()} />);
    expect(screen.getByText('All 1,500 learners were saved.')).toBeInTheDocument();
    expect(screen.queryByTestId('roster-batch-failures-banner')).toBeNull();
  });

  it('keeps committed learners visible as saved when the batch was cancelled', () => {
    render(<RosterBatchStatus flow={flowWith(summary('cancelled', { committed: 700, pending: 800 }))} online t={t} onCancelRequest={vi.fn()} />);
    expect(screen.getByText('700 learners were saved before you stopped. They stay saved.')).toBeInTheDocument();
    expect(screen.queryByText(/learners were saved\.$/)).toBeNull();
  });
});
