import { validateLearnerBatchItems } from './learner-batch-validate.helper';
import { commitLearnerBatchItem } from './learner-batch-item-commit.helper';
import { finalizeLearnerBatch } from './learner-batch-lease.helper';
import {
  ACTOR,
  BATCH,
  SCHOOL,
  TENANT,
  YEAR,
  itemContext,
  itemTx,
  rosterItem,
  validationPrisma,
} from './learner-batch.spec-helper';

/**
 * US-96.1 — Per-learner outcomes in a batch enrolment.
 * Acceptance: BP-BLUEPRINT-0472-AC-001 (requirement BP-BLUEPRINT-0472-001).
 */
describe('US-96.1 BP-BLUEPRINT-0472-AC-001: a learner whose capacity changed fails alone; the batch is not "committed"', () => {
  it('5-learner batch, one section fills mid-batch: four committed, one rejected, completed_with_failures', async () => {
    const items = [1, 2, 3, 4, 5].map((n) => rosterItem(n));
    const findings = await validateLearnerBatchItems(
      validationPrisma() as never,
      { tenantId: TENANT, organizationId: SCHOOL, academicYearId: YEAR },
      items,
    );
    expect(findings.every((f) => f.outcome === 'pending')).toBe(true);

    const outcomes: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      // Item 3's section was filled by a concurrent single enrolment.
      const tx = itemTx(i === 2 ? { capacity: 30, activeInSection: 30 } : {});
      outcomes.push(
        (await commitLearnerBatchItem(tx as never, itemContext(), i)) as string,
      );
    }
    expect(outcomes).toEqual([
      'committed',
      'committed',
      'rejected',
      'committed',
      'committed',
    ]);

    const finalizeTx = {
      learner_batches: {
        findFirst: jest.fn().mockResolvedValue({
          id: BATCH,
          total_items: 5,
          committed_count: 4,
          rejected_count: 1,
          conflicted_count: 0,
          indeterminate_count: 0,
          skipped_duplicate_count: 0,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    await finalizeLearnerBatch(
      {
        $transaction: (fn: (t: unknown) => unknown) => fn(finalizeTx),
      } as never,
      { tenantId: TENANT, organizationId: SCHOOL, batchId: BATCH },
      'lease-1',
      ACTOR,
    );
    expect(
      finalizeTx.learner_batches.updateMany.mock.calls[0][0].data.state,
    ).toBe('completed_with_failures');
  });

  it('restart applies each item at most once: a terminal item is skipped on resume', async () => {
    const terminal = itemTx({ item: null });
    await commitLearnerBatchItem(terminal as never, itemContext(), 0);
    expect(terminal.student_enrollments.create).not.toHaveBeenCalled();
    expect(terminal.learner_batch_items.updateMany).not.toHaveBeenCalled();
  });

  it('a lost lease (cancel or reclaim) stops the worker before any effect', async () => {
    const tx = itemTx({ leaseHeld: false });
    await expect(
      commitLearnerBatchItem(tx as never, itemContext(), 0),
    ).rejects.toThrow('Batch lease lost');
    expect(tx.student_enrollments.create).not.toHaveBeenCalled();
  });
});
