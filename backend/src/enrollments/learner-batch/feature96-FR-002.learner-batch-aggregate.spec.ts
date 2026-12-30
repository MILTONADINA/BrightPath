import { finalizeLearnerBatch } from './learner-batch-lease.helper';
import { ACTOR, BATCH, SCHOOL, TENANT } from './learner-batch.spec-helper';

const key = { tenantId: TENANT, organizationId: SCHOOL, batchId: BATCH };

function prismaWith(batch: Record<string, number> | null) {
  const tx = {
    learner_batches: {
      findFirst: jest.fn().mockResolvedValue(batch && { id: BATCH, ...batch }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  return {
    tx,
    prisma: { $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)) },
  };
}

describe('Feature 96 FR-002 (BP-BLUEPRINT-0472-001): batch aggregate is never committed unless every item is', () => {
  const counts = {
    rejected_count: 0,
    conflicted_count: 0,
    indeterminate_count: 0,
    skipped_duplicate_count: 0,
  };

  it('reports committed only when committed_count equals total_items', async () => {
    const { prisma, tx } = prismaWith({
      ...counts,
      total_items: 3,
      committed_count: 3,
    });
    await finalizeLearnerBatch(prisma as never, key, 'lease', ACTOR);
    expect(tx.learner_batches.updateMany.mock.calls[0][0].data.state).toBe(
      'committed',
    );
  });

  it('reports completed_with_failures when any item is not committed, keeping committed items', async () => {
    const { prisma, tx } = prismaWith({
      ...counts,
      total_items: 5,
      committed_count: 4,
      rejected_count: 1,
    });
    await finalizeLearnerBatch(prisma as never, key, 'lease', ACTOR);
    const update = tx.learner_batches.updateMany.mock.calls[0][0];
    expect(update.data.state).toBe('completed_with_failures');
    expect(update.data).not.toHaveProperty('committed_count');
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'learner_batch.completed_with_failures',
    );
  });

  it('does not finalize while items are still pending (state stays processing)', async () => {
    const { prisma, tx } = prismaWith(null);
    await finalizeLearnerBatch(prisma as never, key, 'lease', ACTOR);
    expect(
      tx.learner_batches.findFirst.mock.calls[0][0].where.pending_count,
    ).toBe(0);
    expect(tx.learner_batches.updateMany).not.toHaveBeenCalled();
  });
});
