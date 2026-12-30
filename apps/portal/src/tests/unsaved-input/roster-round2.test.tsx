import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RosterBatchPage from '@/pages/students/roster-batch/RosterBatchPage';
import { RosterBatchSupersedeDialog } from '@/pages/students/roster-batch/RosterBatchSupersedeDialog';
import { formatRosterBatchString } from '@/pages/students/roster-batch/roster-batch.strings';
import type { LearnerBatchItem, LearnerBatchSummary } from '@/lib/api/learner-batches';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';
import { stayInDialog } from './dialog-round2-helper';
import { emittable } from '@/tests/support/capability-stand-in';
const api = vi.hoisted(() => ({ fetchRosterOptions: vi.fn(), createLearnerBatch: vi.fn(), commitLearnerBatch: vi.fn(), listLearnerBatchItems: vi.fn(), supersedeLearnerBatchItem: vi.fn() }));
vi.mock('@/lib/api/learner-batches', async (original) => ({ ...(await original<typeof import('@/lib/api/learner-batches')>()), ...api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'school-1', profile: { id: 'self', tenant_id: 'tenant-1' } }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', fetchedAtMs: Date.now(), admitted: emittable(['BP-LEARNER-ONBOARD-BATCH-001']) }),
}));
const item: LearnerBatchItem = { item_index: 0, item_id: 'item-1', learner_number: 'LN-1', first_name: 'Test', last_name: 'Learner',
  outcome: 'committed', error_code: null, validation_code: null, policy_version: null, effect_id: null,
  student_id: null, enrollment_id: null, superseding_outcome: null };
function summary(state: LearnerBatchSummary['state']): LearnerBatchSummary {
  return { batch_id: '11111111-1111-4111-8111-111111111111', intent_id: 'idem-0001', organization_id: 'school-1',
    academic_year_id: 'year-1', state, total_items: 1, next_item_index: state === 'committed' ? 1 : 0, contract_version: 1,
    counts: { pending: state === 'committed' ? 0 : 1, committed: state === 'committed' ? 1 : 0, rejected: 0, conflicted: 0, indeterminate: 0, skipped_duplicate: 0 } };
}
beforeEach(() => {
  window.sessionStorage.clear();
  for (const mock of Object.values(api)) mock.mockReset();
  api.fetchRosterOptions.mockResolvedValue({ academic_years: [{ id: 'year-1', name: 'First year', is_current: true }, { id: 'year-2', name: 'Second year', is_current: false }], class_sections: [], academic_years_truncated: false, class_sections_truncated: false });
  api.createLearnerBatch.mockResolvedValue(summary('validated'));
  api.commitLearnerBatch.mockResolvedValue(summary('committed'));
  api.listLearnerBatchItems.mockResolvedValue({ data: [item], meta: { limit: 25, hasMore: false, nextAfter: null } });
});
function show() { return mountGuarded(<QueryClientProvider client={new QueryClient()}><RosterBatchPage /></QueryClientProvider>); }
async function stay() {
  fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
}
async function addRows() {
  const paste = await screen.findByLabelText('Paste rows');
  fireEvent.change(paste, { target: { value: 'LN-1\tTest\tLearner\t\tenrolled' } });
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Add pasted rows' }));
}
it('grid and paste retain refused values, intercept context replacement and leave, committed receipt releases', async () => {
  api.createLearnerBatch.mockRejectedValueOnce({ response: { status: 422, data: { error: { code: 'VALIDATION.FAILED' } } } }).mockResolvedValueOnce(summary('validated'));
  show(); await addRows();
  expect(screen.getByLabelText('First name 1')).toHaveValue('Test');
  expect(screen.getByLabelText('Paste rows')).toHaveValue('');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Academic period' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Second year' })); await stay();
  expect(screen.getByRole('combobox', { name: 'Academic period' })).toHaveTextContent('First year');
  fireEvent.click(screen.getByRole('button', { name: 'Clear all rows' })); await stay();
  expect(screen.getByLabelText('First name 1')).toHaveValue('Test');
  fireEvent.click(screen.getByRole('button', { name: 'Validate' }));
  await screen.findByText(/Something went wrong/);
  leaveEditor(); await stay();
  expect(screen.getByLabelText('First name 1')).toHaveValue('Test');
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Validate' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Commit' }));
  await screen.findByText('1 learner was saved.');
  expect(api.createLearnerBatch.mock.calls[1]).toEqual(api.createLearnerBatch.mock.calls[0]);
  await waitFor(() => expect(unloadPrevented()).toBe(false));
});
it('unsubmitted paste survives the grid being replaced by validation and stays guarded after commit', async () => {
  show(); await addRows();
  fireEvent.change(screen.getByLabelText('Paste rows'), { target: { value: 'Unsubmitted paste' } });
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Validate' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Commit' }));
  await screen.findByText('1 learner was saved.');
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Start a new batch' })); await stay();
  expect(screen.getByText('1 learner was saved.')).toBeInTheDocument();
  leaveEditor(); await stay();
  expect(unloadPrevented()).toBe(true);
});
it('supersede refusal keeps selections, intercepts every close, and releases on the append receipt', async () => {
  const close = vi.fn(); const done = vi.fn();
  api.supersedeLearnerBatchItem.mockRejectedValueOnce(new Error('Refused')).mockResolvedValueOnce({ supersession_id: 'receipt-1' });
  mountGuarded(<RosterBatchSupersedeDialog batchId="batch-1" item={item} online t={formatRosterBatchString} onClose={close} onDone={done} />);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Reason' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Wrong learner' }));
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Add correction' }));
  await screen.findByRole('alert');
  await stayInDialog('Close');
  expect(screen.getByRole('combobox', { name: 'Reason' })).toHaveTextContent('Wrong learner');
  expect(close).not.toHaveBeenCalled(); expect(done).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Add correction' }));
  await waitFor(() => expect(done).toHaveBeenCalledWith(item));
  expect(api.supersedeLearnerBatchItem.mock.calls[1]).toEqual(api.supersedeLearnerBatchItem.mock.calls[0]);
  await waitFor(() => expect(unloadPrevented()).toBe(false));
});
