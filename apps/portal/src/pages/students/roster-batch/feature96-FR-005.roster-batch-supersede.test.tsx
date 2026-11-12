/**
 * Feature 96 FR-005 (BP-BLUEPRINT-0472-001) — correction / exception / appeal
 * appends a reasoned superseding outcome; the original outcome stays visible
 * and only a committed item's correction may withdraw its membership.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { LearnerBatchItem, LearnerBatchSummary } from '@/lib/api/learner-batches';

const api = vi.hoisted(() => ({ supersedeLearnerBatchItem: vi.fn(), listLearnerBatchItems: vi.fn() }));
vi.mock('@/lib/api/learner-batches', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/learner-batches')>()),
  ...api,
}));

import { RosterBatchSupersedeDialog } from './RosterBatchSupersedeDialog';
import { RosterBatchOutcomeTable } from './RosterBatchOutcomeTable';
import { fillRosterBatchTemplate, ROSTER_BATCH_STRINGS, type RosterBatchT } from './roster-batch.strings';

const t: RosterBatchT = (key, vars) => fillRosterBatchTemplate(ROSTER_BATCH_STRINGS[key], vars);

function item(outcome: LearnerBatchItem['outcome'], superseding: string | null = null): LearnerBatchItem {
  return {
    item_index: 2, item_id: 'i2', learner_number: 'LN-3', first_name: 'Amina', last_name: 'Okafor', outcome,
    error_code: outcome === 'rejected' ? 'ENROLMENT.BATCH.CAPACITY_CHANGED' : null, validation_code: null,
    policy_version: null, effect_id: null, student_id: null, enrollment_id: outcome === 'committed' ? 'enr-1' : null,
    superseding_outcome: superseding,
  };
}

const SUMMARY: LearnerBatchSummary = {
  batch_id: 'batch-1', intent_id: 'i', organization_id: 'o', academic_year_id: 'y', state: 'completed_with_failures',
  total_items: 3, next_item_index: 3,
  counts: { pending: 0, committed: 2, rejected: 1, conflicted: 0, indeterminate: 0, skipped_duplicate: 0 },
  contract_version: 1,
};

function openOutcomeSelect() {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /New outcome/ }));
  return screen.getByRole('listbox');
}

describe('feature96 FR-005 append-only supersession', () => {
  beforeEach(() => vi.clearAllMocks());

  it('offers withdrawal only for a correction of a committed item', () => {
    const { rerender } = render(
      <RosterBatchSupersedeDialog batchId="batch-1" item={item('rejected')} online t={t} onClose={vi.fn()} onDone={vi.fn()} />,
    );
    expect(within(openOutcomeSelect()).queryByText('Enrolment withdrawn')).toBeNull();
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });

    rerender(<RosterBatchSupersedeDialog batchId="batch-1" item={item('committed')} online t={t} onClose={vi.fn()} onDone={vi.fn()} />);
    expect(within(openOutcomeSelect()).getByText('Enrolment withdrawn')).toBeInTheDocument();
  });

  it('appends a supersession with its own intent and reports completion', async () => {
    api.supersedeLearnerBatchItem.mockResolvedValue({ supersession_id: 's1' });
    const onDone = vi.fn();
    render(<RosterBatchSupersedeDialog batchId="batch-1" item={item('rejected')} online t={t} onClose={vi.fn()} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add correction' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    const [batchId, itemIndex, body] = api.supersedeLearnerBatchItem.mock.calls[0];
    expect(batchId).toBe('batch-1');
    expect(itemIndex).toBe(2);
    expect(body).toMatchObject({ kind: 'correction', reason_class: 'data_entry_error', outcome: 'resubmission_required' });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('keeps the original outcome visible next to the appended one', async () => {
    api.listLearnerBatchItems.mockResolvedValue({
      data: [item('committed', 'withdrawn')],
      meta: { limit: 25, hasMore: false, nextAfter: null },
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <RosterBatchOutcomeTable summary={SUMMARY} online t={t} onRetry={vi.fn()} onSupersede={vi.fn()} />
      </QueryClientProvider>,
    );
    const row = await screen.findByTestId('roster-outcome-row-2');
    expect(within(row).getByText('Committed')).toBeInTheDocument();
    expect(within(row).getByText('Updated: Enrolment withdrawn')).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Correct or appeal/ })).toBeNull();
  });
});
