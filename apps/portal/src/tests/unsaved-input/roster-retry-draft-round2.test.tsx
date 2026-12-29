import { expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RosterBatchPage from '@/pages/students/roster-batch/RosterBatchPage';
import { saveLearnerBatchResume, clearLearnerBatchResume } from '@/pages/students/roster-batch/roster-batch-session';
import type { LearnerBatchSummary } from '@/lib/api/learner-batches';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';
import { emittable } from '@/tests/support/capability-stand-in';
const api = vi.hoisted(() => ({ fetchRosterOptions: vi.fn(), getLearnerBatch: vi.fn(), createLearnerBatch: vi.fn(), commitLearnerBatch: vi.fn(), listLearnerBatchItems: vi.fn() }));
vi.mock('@/lib/api/learner-batches', async (original) => ({ ...(await original<typeof import('@/lib/api/learner-batches')>()), ...api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'school-1', profile: { id: 'self', tenant_id: 'tenant-1' } }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', fetchedAtMs: Date.now(), admitted: emittable(['BP-LEARNER-ONBOARD-BATCH-001']) }),
}));
const failed: LearnerBatchSummary = { batch_id: 'batch-1', intent_id: 'idem-0001', organization_id: 'school-1', academic_year_id: 'year-1', state: 'completed_with_failures', total_items: 1, next_item_index: 1, contract_version: 1,
  counts: { pending: 0, committed: 0, rejected: 1, conflicted: 0, indeterminate: 0, skipped_duplicate: 0 } };
const item = { item_index: 0, item_id: 'item-1', learner_number: 'LN-1', first_name: 'Test', last_name: 'Learner', outcome: 'rejected', error_code: 'ENROLMENT.BATCH.CAPACITY_CHANGED', validation_code: null, policy_version: null, effect_id: null, student_id: null, enrollment_id: null, superseding_outcome: null };
async function stay() {
  fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
}
it('a retry draft from a resumed failed batch stays guarded across context transfer until its own commit', async () => {
  clearLearnerBatchResume();
  saveLearnerBatchResume({ batchId: 'batch-1', intentId: 'idem-0001', organizationId: 'school-1' });
  api.getLearnerBatch.mockResolvedValue(failed);
  api.fetchRosterOptions.mockResolvedValue({ academic_years: [{ id: 'year-1', name: 'Test year', is_current: true }], class_sections: [] });
  api.listLearnerBatchItems.mockResolvedValue({ data: [item], meta: { limit: 25, hasMore: false, nextAfter: null } });
  api.createLearnerBatch.mockResolvedValue({ ...failed, batch_id: 'batch-2', state: 'validated', next_item_index: 0, counts: { ...failed.counts, pending: 1, rejected: 0 } });
  api.commitLearnerBatch.mockResolvedValue({ ...failed, batch_id: 'batch-2', state: 'committed', counts: { ...failed.counts, committed: 1, rejected: 0 } });
  mountGuarded(<QueryClientProvider client={new QueryClient()}><RosterBatchPage /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Fix and add learner LN-1 again' }));
  expect(unloadPrevented()).toBe(true);
  leaveEditor(); await stay();
  fireEvent.click(screen.getByRole('button', { name: /^Start a new batch/ })); await stay();
  fireEvent.click(screen.getByRole('button', { name: /^Start a new batch/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Leave and discard' })).not.toBeInTheDocument());
  expect(await screen.findByLabelText('First name 1')).toHaveValue('Test');
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Validate' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Commit' }));
  await screen.findByText('1 learner was saved.');
  await waitFor(() => expect(unloadPrevented()).toBe(false));
  clearLearnerBatchResume();
});
