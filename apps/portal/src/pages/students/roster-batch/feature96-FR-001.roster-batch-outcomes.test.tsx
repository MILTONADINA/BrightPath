/**
 * Feature 96 FR-001 (BP-BLUEPRINT-0472-001) — one independent outcome per
 * learner item, shown as text + icon (never colour alone), with a retry only
 * for retryable codes and never for an indeterminate item.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { LearnerBatchItem } from '@/lib/api/learner-batches';
import { RosterBatchOutcomeChip } from './RosterBatchOutcomeChip';
import { outcomePresentation } from './RosterBatchOutcomeChip.helpers';
import { isRetryableItem, isSupersedableItem } from './RosterBatchOutcomeTable.helpers';
import { formatRosterBatchString, type RosterBatchT } from './roster-batch.strings';

const t: RosterBatchT = (key, vars) => formatRosterBatchString(key, vars);

function item(outcome: LearnerBatchItem['outcome'], code: string | null = null): LearnerBatchItem {
  return {
    item_index: 0, item_id: 'i0', learner_number: 'LN-1', first_name: 'A', last_name: 'B', outcome,
    error_code: code, validation_code: null, policy_version: null, effect_id: null, student_id: null,
    enrollment_id: null, superseding_outcome: null,
  };
}

describe('feature96 FR-001 per-learner outcomes', () => {
  it.each([
    ['committed', 'Committed'],
    ['rejected', 'Rejected'],
    ['conflicted', 'Conflicted'],
    ['indeterminate', 'Needs confirmation'],
    ['skipped_duplicate', 'Skipped duplicate'],
  ] as const)('renders %s with its own text label and an icon', (outcome, label) => {
    const { container } = render(<RosterBatchOutcomeChip outcome={outcome} ready={false} t={t} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('labels a pending item Ready after validation and Waiting during processing', () => {
    expect(outcomePresentation('pending', true).label).toBe('outcomeReady');
    expect(outcomePresentation('pending', false).label).toBe('outcomePending');
  });

  it('offers Fix-and-add-again only for retryable codes, never for committed or indeterminate items', () => {
    expect(isRetryableItem(item('rejected', 'ENROLMENT.BATCH.CAPACITY_CHANGED'))).toBe(true);
    expect(isRetryableItem(item('conflicted', 'ENROLMENT.BATCH.CONTENTION'))).toBe(true);
    expect(isRetryableItem(item('indeterminate', 'ENROLMENT.BATCH.OUTCOME_UNKNOWN'))).toBe(false);
    expect(isRetryableItem(item('skipped_duplicate', 'ENROLMENT.BATCH.DUPLICATE_LEARNER_NUMBER'))).toBe(false);
    expect(isRetryableItem(item('committed'))).toBe(false);
    expect(isRetryableItem(item('pending'))).toBe(false);
  });

  it('allows a correction only on a decided item of a finished batch', () => {
    expect(isSupersedableItem(item('committed'), 'completed_with_failures')).toBe(true);
    expect(isSupersedableItem(item('pending'), 'completed_with_failures')).toBe(false);
    expect(isSupersedableItem(item('committed'), 'processing')).toBe(false);
    expect(isSupersedableItem({ ...item('committed'), superseding_outcome: 'withdrawn' }, 'committed')).toBe(false);
  });
});
