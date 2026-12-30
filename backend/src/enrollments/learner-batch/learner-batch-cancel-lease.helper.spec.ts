import { cancelLearnerBatch } from './learner-batch-cancel.helper';
import {
  claimLearnerBatchLease,
  finalizeLearnerBatch,
  releaseLearnerBatchLease,
} from './learner-batch-lease.helper';
import { ACTOR, BATCH, SCHOOL, TENANT } from './learner-batch.spec-helper';

const key = { tenantId: TENANT, organizationId: SCHOOL, batchId: BATCH };

function txPrisma(tx: unknown) {
  return { $transaction: jest.fn((run: (t: unknown) => unknown) => run(tx)) };
}

describe('cancelLearnerBatch', () => {
  const batch = { id: BATCH, organization_id: SCHOOL } as never;
  const actor = { tenantId: TENANT, actorId: ACTOR };
  const mkTx = (count: number) => ({
    learner_batches: { updateMany: jest.fn().mockResolvedValue({ count }) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  });

  it('flips only committable batches in this tenant and school, clears the lease and audits', async () => {
    const tx = mkTx(1);
    await cancelLearnerBatch(txPrisma(tx) as never, actor, batch);
    const arg = tx.learner_batches.updateMany.mock.calls[0][0];
    expect(arg.where).toEqual({
      id: BATCH,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      state: { in: ['validated', 'processing'] },
    });
    expect(arg.data).toMatchObject({
      state: 'cancelled',
      lease_owner: null,
      lease_expires_at: null,
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('is idempotent: an already finished batch writes no second audit row', async () => {
    const tx = mkTx(0);
    await cancelLearnerBatch(txPrisma(tx) as never, actor, batch);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});

describe('learner batch lease', () => {
  it('claims with a fresh owner, scoped predicates and an expiry window', async () => {
    const prisma = {
      learner_batches: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const owner = await claimLearnerBatchLease(prisma as never, key);
    const arg = prisma.learner_batches.updateMany.mock.calls[0][0];
    expect(arg.where).toMatchObject({
      id: BATCH,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      state: { in: ['validated', 'processing'] },
    });
    expect(arg.where.OR).toEqual([
      { lease_owner: null },
      { lease_expires_at: { lt: expect.any(Date) } },
    ]);
    expect(arg.data.lease_owner).toBe(owner);
    expect(arg.data.state).toBe('processing');
    expect(arg.data.lease_expires_at.getTime()).toBeGreaterThan(Date.now());
  });

  it('refuses a claim when another worker holds the lease or the batch is finished', async () => {
    const prisma = {
      learner_batches: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    await expect(
      claimLearnerBatchLease(prisma as never, key),
    ).rejects.toMatchObject({
      code: 'ENROLMENT.BATCH.NOT_COMMITTABLE',
    });
  });

  it('releases only the lease the caller owns', async () => {
    const prisma = {
      learner_batches: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    await releaseLearnerBatchLease(prisma as never, key, 'me');
    expect(prisma.learner_batches.updateMany).toHaveBeenCalledWith({
      where: {
        id: BATCH,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        lease_owner: 'me',
      },
      data: {
        lease_owner: null,
        lease_expires_at: null,
        updated_at: expect.any(Date),
      },
    });
  });

  describe('finalize', () => {
    const mkTx = (batch: unknown) => ({
      learner_batches: {
        findFirst: jest.fn().mockResolvedValue(batch),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    });
    const counts = {
      total_items: 3,
      rejected_count: 0,
      conflicted_count: 0,
      indeterminate_count: 0,
      skipped_duplicate_count: 0,
    };

    it('marks committed only when every item committed', async () => {
      const tx = mkTx({ id: BATCH, committed_count: 3, ...counts });
      await finalizeLearnerBatch(txPrisma(tx) as never, key, 'me', ACTOR);
      expect(tx.learner_batches.findFirst.mock.calls[0][0].where).toMatchObject(
        {
          lease_owner: 'me',
          state: 'processing',
          pending_count: 0,
          organization_id: SCHOOL,
        },
      );
      expect(tx.learner_batches.updateMany.mock.calls[0][0]).toMatchObject({
        where: { id: BATCH, tenant_id: TENANT, lease_owner: 'me' },
        data: { state: 'committed', lease_owner: null },
      });
      expect(JSON.stringify(tx.audit_logs.create.mock.calls[0][0])).toContain(
        'learner_batch.committed',
      );
    });

    it('marks completed_with_failures when any item did not commit', async () => {
      const tx = mkTx({
        id: BATCH,
        committed_count: 2,
        ...counts,
        rejected_count: 1,
      });
      await finalizeLearnerBatch(txPrisma(tx) as never, key, 'me', ACTOR);
      expect(tx.learner_batches.updateMany.mock.calls[0][0].data.state).toBe(
        'completed_with_failures',
      );
      expect(JSON.stringify(tx.audit_logs.create.mock.calls[0][0])).toContain(
        'learner_batch.completed_with_failures',
      );
    });

    it('does nothing when the lease was lost or items are still pending', async () => {
      const tx = mkTx(null);
      await finalizeLearnerBatch(txPrisma(tx) as never, key, 'me', ACTOR);
      expect(tx.learner_batches.updateMany).not.toHaveBeenCalled();
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    });
  });
});
