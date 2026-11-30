import { ConflictException } from '@nestjs/common';
import {
  commitLearnerBatchItem,
  LEARNER_BATCH_POLICY_VERSION,
} from './learner-batch-item-commit.helper';
import { runLearnerBatchChunk } from './learner-batch-chunk.helper';
import {
  itemContext,
  itemTx,
  PUBLISHED_POLICY,
} from './learner-batch.spec-helper';

jest.mock('../enrollment-serializable-transaction', () => ({
  runEnrollmentSerializableTransaction: jest.fn(),
}));
import { runEnrollmentSerializableTransaction } from '../enrollment-serializable-transaction';

describe('Feature 96 FR-003 (BP-BLUEPRINT-0472-001): capacity and policy evaluated per item at its own commit', () => {
  it('rejects an item whose section filled since validation, recording policy version and capacity snapshot', async () => {
    const tx = itemTx({ capacity: 30, activeInSection: 30 });
    const outcome = await commitLearnerBatchItem(tx as never, itemContext(), 0);
    expect(outcome).toBe('rejected');
    const data = tx.learner_batch_items.updateMany.mock.calls[0][0].data;
    expect(data).toMatchObject({
      error_code: 'ENROLMENT.BATCH.CAPACITY_CHANGED',
      policy_version: LEARNER_BATCH_POLICY_VERSION,
      capacity_snapshot: { capacity: 30, active: 30 },
    });
    expect(tx.student_enrollments.create).not.toHaveBeenCalled();
    expect(tx.students.create).not.toHaveBeenCalled();
  });

  it('recounts inside the item transaction after locking the section row (recount-then-insert)', async () => {
    const tx = itemTx({ capacity: 30, activeInSection: 29 });
    await commitLearnerBatchItem(tx as never, itemContext(), 0);
    const lockSql = JSON.stringify(tx.$queryRaw.mock.calls[0][0]);
    expect(lockSql).toContain('FOR UPDATE');
    expect(tx.student_enrollments.count).toHaveBeenCalled();
    expect(tx.student_enrollments.create).toHaveBeenCalled();
  });

  it('a failing item does not abort the others: the chunk records it and continues', async () => {
    const mocked = runEnrollmentSerializableTransaction as jest.Mock;
    mocked
      .mockResolvedValueOnce('committed')
      .mockRejectedValueOnce(new ConflictException('contention'))
      .mockResolvedValueOnce('committed');
    const failureTx = {
      learner_batch_items: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      learner_batches: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      enrolment_prerequisite_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(PUBLISHED_POLICY),
      },
      learner_batch_items: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { item_index: 0 },
            { item_index: 1 },
            { item_index: 2 },
          ]),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(failureTx)),
    };
    const processed = await runLearnerBatchChunk(
      prisma as never,
      itemContext(),
    );
    expect(processed).toBe(3);
    expect(mocked).toHaveBeenCalledTimes(3);
    expect(
      failureTx.learner_batch_items.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: { item_index: 1, outcome: 'pending' },
      data: { outcome: 'conflicted', error_code: 'ENROLMENT.BATCH.CONTENTION' },
    });
  });
});
