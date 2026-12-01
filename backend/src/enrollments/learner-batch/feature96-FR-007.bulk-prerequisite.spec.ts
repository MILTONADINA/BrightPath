import { runEnrollmentSerializableTransaction } from '../enrollment-serializable-transaction';
import { runLearnerBatchChunk } from './learner-batch-chunk.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  GRADE,
  itemContext,
  itemTx,
  PUBLISHED_POLICY,
  SCHOOL,
  SECTION,
  TENANT,
} from './learner-batch.spec-helper';

jest.mock('../enrollment-serializable-transaction', () => ({
  runEnrollmentSerializableTransaction: jest.fn(),
}));

const mocked = runEnrollmentSerializableTransaction as jest.Mock;

/** Narrows a test double to the client type it stands in for (no unchecked `never`/`unknown`). */
function asPrisma(double: object): PrismaService {
  return double as PrismaService;
}

/** Prisma double for the chunk: pending items 0..n-1 and a policy-table read. */
function chunkPrisma(policy: unknown, pendingCount = 3): PrismaService {
  return asPrisma({
    enrolment_prerequisite_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(policy),
    },
    learner_batch_items: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          Array.from({ length: pendingCount }, (_, i) => ({ item_index: i })),
        ),
    },
    $transaction: jest.fn(),
  });
}

function rowFor(index: number) {
  return {
    item_index: index,
    learner_number: `LN-${index}`,
    first_name: `First${index}`,
    last_name: `Last${index}`,
    grade_level_id: GRADE,
    class_section_id: SECTION,
    date_of_birth: new Date('2015-01-01'),
    gender: 'female',
    outcome: 'pending',
  };
}

describe('feature-96 FR-002 BP-ENROLMENT-CREATE-001: bulk enrolment is gated by the published policy', () => {
  beforeEach(() => mocked.mockReset());

  it('refuses the whole bulk request with no published policy, before any item effect', async () => {
    const prisma = chunkPrisma(null);
    await expect(
      runLearnerBatchChunk(prisma, itemContext()),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED' },
    });
    expect(prisma.learner_batch_items.findMany).not.toHaveBeenCalled();
    expect(mocked).not.toHaveBeenCalled();
  });

  it('treats a published policy with no prerequisite kinds as not configured (fail closed)', async () => {
    const prisma = chunkPrisma({
      id: 'policy-empty',
      configuration: { prerequisite_kinds: [] },
    });
    await expect(
      runLearnerBatchChunk(prisma, itemContext()),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED' },
    });
    expect(mocked).not.toHaveBeenCalled();
  });

  it('reads the policy with the batch tenant and school predicates', async () => {
    const prisma = chunkPrisma(null);
    await expect(runLearnerBatchChunk(prisma, itemContext())).rejects.toThrow();
    expect(
      prisma.enrolment_prerequisite_policy_versions.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'published',
        }),
      }),
    );
  });

  it('refuses one ineligible learner as conflicted and commits the other items', async () => {
    const tx0 = itemTx({ item: rowFor(0), learner: null });
    const tx1 = itemTx({
      item: rowFor(1),
      learner: {
        id: 'st-withdrawn',
        organization_id: SCHOOL,
        current_status: 'withdrawn',
        deleted_at: null,
      },
    });
    const tx2 = itemTx({ item: rowFor(2), learner: null });
    const queue = [tx0, tx1, tx2];
    mocked.mockImplementation((_p: unknown, fn: (tx: unknown) => unknown) =>
      fn(queue.shift()),
    );

    const processed = await runLearnerBatchChunk(
      chunkPrisma(PUBLISHED_POLICY),
      itemContext(),
    );

    expect(processed).toBe(3);
    expect(mocked).toHaveBeenCalledTimes(3);
    expect(
      tx0.learner_batch_items.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      outcome: 'committed',
    });
    expect(
      tx1.learner_batch_items.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      outcome: 'conflicted',
      error_code: 'ENROLMENT.BATCH.LEARNER_CONFLICT',
    });
    expect(tx1.student_enrollments.create).not.toHaveBeenCalled();
    expect(
      tx2.learner_batch_items.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      outcome: 'committed',
    });
    expect(tx2.student_enrollments.create).toHaveBeenCalledTimes(1);
  });

  it.each(['active', 'admitted', 'enrolled'])(
    'an existing learner with status %s passes the shared policy-v1 status check and commits',
    async (status) => {
      const tx = itemTx({
        item: rowFor(0),
        learner: {
          id: 'st-known',
          organization_id: SCHOOL,
          current_status: status,
          deleted_at: null,
        },
      });
      mocked.mockImplementation((_p: unknown, fn: (t: unknown) => unknown) =>
        fn(tx),
      );

      const processed = await runLearnerBatchChunk(
        chunkPrisma(PUBLISHED_POLICY, 1),
        itemContext(),
      );

      expect(processed).toBe(1);
      expect(
        tx.learner_batch_items.updateMany.mock.calls[0][0].data,
      ).toMatchObject({ outcome: 'committed' });
      expect(tx.students.create).not.toHaveBeenCalled();
      expect(tx.student_enrollments.create).toHaveBeenCalledTimes(1);
    },
  );
});
