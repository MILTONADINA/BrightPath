/**
 * Feature 96 FR-004 (BP-BLUEPRINT-0472-001) — validate-then-commit with one
 * batch intent: the same draft reuses its intent, commit loops chunk by chunk
 * with progress-bound idempotency keys, a lost answer becomes "status
 * unknown", and Resume continues the same batch with the same intent.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { LearnerBatchSummary } from '@/lib/api/learner-batches';

const api = vi.hoisted(() => ({
  createLearnerBatch: vi.fn(),
  commitLearnerBatch: vi.fn(),
  getLearnerBatch: vi.fn(),
  cancelLearnerBatch: vi.fn(),
}));
vi.mock('@/lib/api/learner-batches', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/learner-batches')>()),
  ...api,
}));

import { learnerBatchCommitKey } from '@/lib/api/learner-batches';
import { LearnerBatchIntentMemo, loadLearnerBatchResume, saveLearnerBatchResume } from './roster-batch-session';
import { useRosterBatchFlow } from './useRosterBatchFlow';
import { newRosterRow } from './roster-batch-model';

const COHORTS = [{ id: 'sec', name: '7A', grade_level_id: 'g7', academic_year_id: 'y1', class_name: null }];
const ROWS = [newRosterRow({ learner_number: 'LN-1', first_name: 'A', last_name: 'B', cohort_id: 'sec' })];

function summary(state: LearnerBatchSummary['state'], next: number, pending: number, committed: number): LearnerBatchSummary {
  return {
    batch_id: 'batch-1', intent_id: 'x', organization_id: 'org-1', academic_year_id: 'y1', state,
    total_items: 250, next_item_index: next,
    counts: { pending, committed, rejected: 250 - pending - committed, conflicted: 0, indeterminate: 0, skipped_duplicate: 0 },
    contract_version: 1,
  };
}

describe('feature96 FR-004 intent, commit loop and resume', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  it('reuses the intent for the same draft and issues a new one when the draft changes', () => {
    const memo = new LearnerBatchIntentMemo();
    const first = memo.intentFor('digest-a');
    expect(memo.intentFor('digest-a')).toBe(first);
    expect(memo.intentFor('digest-b')).not.toBe(first);
  });

  it('binds commit keys to the intent and progress point', () => {
    expect(learnerBatchCommitKey('i', 100, 0)).toBe('i:commit:100:0');
    expect(learnerBatchCommitKey('i', 100, 1)).not.toBe(learnerBatchCommitKey('i', 100, 0));
  });

  it('stores only ids for resume and ignores a pointer from another school', () => {
    saveLearnerBatchResume({ batchId: 'b', intentId: 'i', organizationId: 'org-1' });
    const raw = window.sessionStorage.getItem('brightpath.feature96.rosterBatch.resume') ?? '';
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual(['batchId', 'intentId', 'organizationId']);
    expect(loadLearnerBatchResume('org-1')).toEqual({ batchId: 'b', intentId: 'i', organizationId: 'org-1' });
    expect(loadLearnerBatchResume('org-2')).toBeNull();
  });

  it('commits chunk by chunk with the batch intent until the batch is terminal', async () => {
    api.createLearnerBatch.mockResolvedValue(summary('validated', 0, 250, 0));
    api.commitLearnerBatch
      .mockResolvedValueOnce(summary('processing', 100, 150, 100))
      .mockResolvedValueOnce(summary('processing', 200, 50, 200))
      .mockResolvedValueOnce(summary('completed_with_failures', 250, 0, 249));
    const { result } = renderHook(() => useRosterBatchFlow('org-1', true));
    await waitFor(() => expect(result.current.phase).toBe('idle'));

    await act(() => result.current.validate(ROWS, 'y1', COHORTS));
    const intent = api.createLearnerBatch.mock.calls[0][0].intent_id;
    await act(() => result.current.commit());

    expect(api.commitLearnerBatch).toHaveBeenCalledTimes(3);
    expect(api.commitLearnerBatch.mock.calls.map((c) => c[1])).toEqual([intent, intent, intent]);
    expect(api.commitLearnerBatch.mock.calls.map((c) => c[2])).toEqual([
      `${intent}:commit:0:0`,
      `${intent}:commit:100:0`,
      `${intent}:commit:200:0`,
    ]);
    expect(result.current.summary?.state).toBe('completed_with_failures');
    expect(result.current.phase).toBe('idle');
  });

  it('turns a lost commit answer into "status unknown" and resumes the same batch and intent', async () => {
    api.createLearnerBatch.mockResolvedValue(summary('validated', 0, 250, 0));
    api.commitLearnerBatch.mockRejectedValueOnce(new Error('Network Error'));
    const { result } = renderHook(() => useRosterBatchFlow('org-1', true));
    await waitFor(() => expect(result.current.phase).toBe('idle'));
    await act(() => result.current.validate(ROWS, 'y1', COHORTS));
    const intent = api.createLearnerBatch.mock.calls[0][0].intent_id;

    await act(() => result.current.commit());
    expect(result.current.phase).toBe('unknown');
    expect(result.current.error).toBeNull();

    // The lost call had in fact committed the first chunk.
    api.getLearnerBatch.mockResolvedValueOnce(summary('processing', 100, 150, 100));
    api.commitLearnerBatch
      .mockResolvedValueOnce(summary('processing', 200, 50, 200))
      .mockResolvedValueOnce(summary('committed', 250, 0, 250));
    await act(() => result.current.refresh());

    expect(api.commitLearnerBatch.mock.calls.slice(1).map((c) => [c[0], c[1], c[2]])).toEqual([
      ['batch-1', intent, `${intent}:commit:100:0`],
      ['batch-1', intent, `${intent}:commit:200:0`],
    ]);
    expect(result.current.summary?.state).toBe('committed');
  });

  it('sends nothing while offline', async () => {
    const { result } = renderHook(() => useRosterBatchFlow('org-1', false));
    await waitFor(() => expect(result.current.phase).toBe('idle'));
    await act(() => result.current.validate(ROWS, 'y1', COHORTS));
    expect(api.createLearnerBatch).not.toHaveBeenCalled();
  });
});
