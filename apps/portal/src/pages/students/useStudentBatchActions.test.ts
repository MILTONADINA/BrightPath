/**
 * Feature 96 US-96.1 — the Students-area batch hook never reports a partial
 * roster batch as committed and keeps every learner's outcome independent
 * (BP-BLUEPRINT-0472-AC-001; FR-001, FR-002).
 */
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { LearnerBatchItem, LearnerBatchSummary } from '@/lib/api/learner-batches';

vi.mock('@/hooks/useExport', () => ({ useExport: () => ({ exportToCSV: vi.fn() }) }));
vi.mock('@/hooks/useStudents', () => ({ useDeleteStudent: () => ({ mutate: vi.fn() }) }));

import { useStudentBatchActions } from './useStudentBatchActions';

function summary(state: LearnerBatchSummary['state'], counts: Partial<LearnerBatchSummary['counts']>, total = 5): LearnerBatchSummary {
  return {
    batch_id: '11111111-1111-4111-8111-111111111111',
    intent_id: '22222222-2222-4222-8222-222222222222',
    organization_id: '33333333-3333-4333-8333-333333333333',
    academic_year_id: '44444444-4444-4444-8444-444444444444',
    state,
    total_items: total,
    next_item_index: total,
    counts: { pending: 0, committed: 0, rejected: 0, conflicted: 0, indeterminate: 0, skipped_duplicate: 0, ...counts },
    contract_version: 1,
  };
}

function item(index: number, outcome: LearnerBatchItem['outcome'], code: string | null = null): LearnerBatchItem {
  return {
    item_index: index,
    item_id: `00000000-0000-4000-8000-00000000000${index}`,
    learner_number: `LN-${index + 1}`,
    first_name: 'Amina',
    last_name: `Learner ${index + 1}`,
    outcome,
    error_code: code,
    validation_code: null,
    policy_version: outcome === 'committed' || code ? 'policy-v1' : null,
    effect_id: outcome === 'committed' ? `eeeeeeee-0000-4000-8000-00000000000${index}` : null,
    student_id: null,
    enrollment_id: null,
    superseding_outcome: null,
  };
}

describe('useStudentBatchActions', () => {
  it('useStudentBatchActions BP-BLUEPRINT-0472-AC-001 keeps each learner outcome independent and never reports a partial batch as committed', () => {
    const items = [
      item(0, 'committed'),
      item(1, 'committed'),
      item(2, 'rejected', 'ENROLMENT.BATCH.CAPACITY_CHANGED'),
      item(3, 'committed'),
      item(4, 'committed'),
    ];
    const partial = summary('completed_with_failures', { committed: 4, rejected: 1 });
    const { result } = renderHook(() =>
      useStudentBatchActions([], [], () => undefined, { summary: partial, items }),
    );

    // The aggregate is never "committed" when one learner failed.
    expect(result.current.batchOutcome.verdict).toBe('completed_with_failures');
    expect(result.current.batchOutcome.fullyCommitted).toBe(false);
    expect(result.current.batchOutcome.saved).toBe(4);
    expect(result.current.batchOutcome.attention).toBe(1);

    // Each learner keeps its own outcome; the failure does not hide the others.
    expect(result.current.learnerOutcomes.map((o) => o.outcome)).toEqual([
      'committed',
      'committed',
      'rejected',
      'committed',
      'committed',
    ]);
    expect(result.current.learnerOutcomes[2]).toMatchObject({
      learnerNumber: 'LN-3',
      code: 'ENROLMENT.BATCH.CAPACITY_CHANGED',
    });
  });

  it('downgrades a server "committed" state whose counts disagree, and reports success only when every item committed', () => {
    const inconsistent = summary('committed', { committed: 4, rejected: 1 });
    const { result, rerender } = renderHook(
      ({ s }: { s: LearnerBatchSummary }) => useStudentBatchActions([], [], () => undefined, { summary: s }),
      { initialProps: { s: inconsistent } },
    );
    expect(result.current.batchOutcome.verdict).toBe('completed_with_failures');
    expect(result.current.batchOutcome.fullyCommitted).toBe(false);

    rerender({ s: summary('committed', { committed: 5 }) });
    expect(result.current.batchOutcome.verdict).toBe('committed');
    expect(result.current.batchOutcome.fullyCommitted).toBe(true);
  });

  it('keeps the existing selection actions and reports no batch when none is given', () => {
    const { result } = renderHook(() => useStudentBatchActions([], [], () => undefined));
    expect(typeof result.current.exportSelected).toBe('function');
    expect(typeof result.current.deleteSelected).toBe('function');
    expect(result.current.batchOutcome.verdict).toBe('none');
    expect(result.current.learnerOutcomes).toEqual([]);
  });
});
