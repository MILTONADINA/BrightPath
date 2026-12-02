import { schoolCapabilityGrants } from '../../auth/role-grants/school-capability-grants.helper';
import { validateEnrolmentBatch } from './enrolment-batch-create.helper';
import { runEnrollmentSerializableTransaction } from '../enrollment-serializable-transaction';
import { runLearnerBatchChunk } from '../learner-batch/learner-batch-chunk.helper';
import {
  commitEnrolmentBatchItem,
  enrolmentBatchFailure,
  ENROLMENT_BATCH_POLICY_VERSION,
} from './enrolment-batch-item.helper';
import {
  asPrisma,
  asTx,
  context,
  itemTx,
  SCHOOL,
  POLICY,
  input,
} from './enrolment-batch.spec-helper';

jest.mock('../../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual(
    '../../auth/role-grants/school-capability-grants.helper',
  ),
  schoolCapabilityGrants: jest.fn(),
}));
jest.mock('../enrollment-serializable-transaction', () => ({
  runEnrollmentSerializableTransaction: jest.fn(),
}));

beforeEach(() => {
  jest
    .mocked(schoolCapabilityGrants)
    .mockResolvedValue([{ organizationId: SCHOOL }]);
  jest.mocked(runEnrollmentSerializableTransaction).mockReset();
});

describe('Feature 96 FR-003 / FR-007 moved membership assertions: row 55 shared per-item policy', () => {
  it('BP-ENROLMENT-BATCH-AC-001: period ending after validation refuses only that commit and the next item commits', async () => {
    const ended = itemTx();
    const next = itemTx();
    const findings = await validateEnrolmentBatch(
      asTx(ended),
      context.tenantId,
      input,
    );
    expect(findings[0].outcome).toBe('pending');
    expect(ended.enrolment_memberships.create).not.toHaveBeenCalled();
    ended.academic_years.findFirst.mockResolvedValue({
      status: 'active',
      end_date: new Date('2000-01-01'),
    });
    // One batch targets one cohort/year. The next transaction observes the
    // year reopened (end date corrected); an unchanged ended year must refuse
    // every new effect, not just the first one.
    const queue = [ended, next];
    jest
      .mocked(runEnrollmentSerializableTransaction)
      .mockImplementation(async (_prisma, run) => {
        const tx = queue.shift();
        if (!tx) throw new Error('Unexpected transaction');
        return run(asTx(tx));
      });
    const failureTx = itemTx();
    const prisma = {
      learner_batch_items: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ item_index: 0 }, { item_index: 1 }]),
      },
      $transaction: jest.fn(async (run: (tx: object) => Promise<void>) =>
        run(failureTx),
      ),
    };
    expect(
      await runLearnerBatchChunk(asPrisma(prisma), context, {
        commitItem: (tx, index) => commitEnrolmentBatchItem(tx, context, index),
        failure: enrolmentBatchFailure,
      }),
    ).toBe(2);
    expect(ended.enrolment_memberships.create).not.toHaveBeenCalled();
    expect(
      ended.enrolment_prerequisite_records.updateMany,
    ).not.toHaveBeenCalled();
    expect(failureTx.learner_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ item_index: 0, outcome: 'pending' }),
        data: expect.objectContaining({
          outcome: 'conflicted',
          error_code: 'ENROLMENT_PERIOD_NOT_OPEN',
          policy_version: `${ENROLMENT_BATCH_POLICY_VERSION}:${POLICY}`,
        }),
      }),
    );
    expect(next.enrolment_memberships.create).toHaveBeenCalledTimes(1);
    expect(next.learner_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          outcome: 'committed',
          policy_version: `${ENROLMENT_BATCH_POLICY_VERSION}:${POLICY}`,
        }),
      }),
    );
  });
  it('retains the full-capacity snapshot and policy reason on only the refused item', async () => {
    const tx = itemTx();
    tx.$queryRaw
      .mockReset()
      .mockResolvedValueOnce([{ cohort_key: 'cohort' }])
      .mockResolvedValue([{ capacity: 30, active: 30 }]);
    tx.enrolment_memberships.create.mockRejectedValue(
      new Error('academic.cohort_capacity_full'),
    );
    jest
      .mocked(runEnrollmentSerializableTransaction)
      .mockImplementation(async (_prisma, run) => run(asTx(tx)));
    const failureTx = itemTx();
    const prisma = {
      learner_batch_items: {
        findMany: jest.fn().mockResolvedValue([{ item_index: 0 }]),
      },
      $transaction: jest.fn(async (run: (client: object) => Promise<void>) =>
        run(failureTx),
      ),
    };
    expect(
      await runLearnerBatchChunk(asPrisma(prisma), context, {
        commitItem: (client, index) =>
          commitEnrolmentBatchItem(client, context, index),
        failure: enrolmentBatchFailure,
      }),
    ).toBe(1);
    expect(failureTx.learner_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ item_index: 0, outcome: 'pending' }),
        data: expect.objectContaining({
          outcome: 'conflicted',
          error_code: 'ENROLMENT_COHORT_FULL',
          policy_version: `${ENROLMENT_BATCH_POLICY_VERSION}:${POLICY}`,
          capacity_snapshot: { capacity: 30, active: 30 },
        }),
      }),
    );
    expect(tx.enrolment_prerequisite_records.updateMany).not.toHaveBeenCalled();
    expect(tx.students.create).not.toHaveBeenCalled();
  });

  it('recounts inside the item transaction after taking the canonical cohort lock, before inserting its membership', async () => {
    const tx = itemTx();
    await commitEnrolmentBatchItem(asTx(tx), context, 0);
    expect(JSON.stringify(tx.$executeRaw.mock.calls[0][0])).toContain(
      'pg_advisory_xact_lock',
    );
    expect(JSON.stringify(tx.$queryRaw.mock.calls[1][0])).toContain('count(*)');
    expect(tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.$queryRaw.mock.invocationCallOrder[1],
    );
    expect(tx.$queryRaw.mock.invocationCallOrder[1]).toBeLessThan(
      tx.enrolment_memberships.create.mock.invocationCallOrder[0],
    );
    expect(tx.enrolment_memberships.create).toHaveBeenCalledTimes(1);
    expect(tx.learner_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          capacity_snapshot: { capacity: 30, active: 29 },
        }),
      }),
    );
  });
  it.each(['active', 'admitted', 'enrolled'])(
    'status %s writes one membership, consumes its prerequisite and never creates a learner',
    async (status) => {
      const tx = itemTx();
      tx.students.findFirst.mockResolvedValue({
        id: 'known',
        current_status: status,
      });
      await expect(
        commitEnrolmentBatchItem(asTx(tx), context, 0),
      ).resolves.toBe('committed');
      expect(tx.enrolment_memberships.create).toHaveBeenCalledTimes(1);
      expect(
        tx.enrolment_prerequisite_records.updateMany,
      ).toHaveBeenCalledTimes(1);
      expect(tx.students.create).not.toHaveBeenCalled();
      expect(tx.student_enrollments.create).not.toHaveBeenCalled();
    },
  );

  it.each(['withdrawn', 'suspended', 'deleted', 'graduated'])(
    'status %s is refused before membership or prerequisite consumption',
    async (status) => {
      const tx = itemTx();
      tx.students.findFirst.mockResolvedValue({
        id: 'known',
        current_status: status,
      });
      await expect(
        commitEnrolmentBatchItem(asTx(tx), context, 0),
      ).rejects.toMatchObject({
        response: {
          code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED',
          policy_version: `${ENROLMENT_BATCH_POLICY_VERSION}:${POLICY}`,
        },
      });
      expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
      expect(
        tx.enrolment_prerequisite_records.updateMany,
      ).not.toHaveBeenCalled();
      expect(tx.students.create).not.toHaveBeenCalled();
    },
  );

  it.each(['academic.cohort_capacity_full', 'academic.cohort_not_current'])(
    'records a typed capacity/cohort drift refusal for %s',
    async (trigger) => {
      const tx = itemTx();
      tx.enrolment_memberships.create.mockRejectedValue(new Error(trigger));
      await expect(
        commitEnrolmentBatchItem(asTx(tx), context, 0),
      ).rejects.toMatchObject({
        response: {
          code: trigger.endsWith('full')
            ? 'ENROLMENT_COHORT_FULL'
            : 'ENROLMENT_COHORT_NOT_CURRENT',
          policy_version: `${ENROLMENT_BATCH_POLICY_VERSION}:${POLICY}`,
        },
      });
      expect(
        tx.enrolment_prerequisite_records.updateMany,
      ).not.toHaveBeenCalled();
      expect(tx.learner_batch_items.updateMany).not.toHaveBeenCalled();
      expect(tx.students.create).not.toHaveBeenCalled();
    },
  );

  it('refuses a cohort superseded after validation before insertion', async () => {
    const tx = itemTx();
    tx.academic_cohort_versions.findFirst.mockResolvedValue({
      status: 'superseded',
      calendar_version_id: 'calendar',
    });
    await expect(
      commitEnrolmentBatchItem(asTx(tx), context, 0),
    ).rejects.toMatchObject({
      response: {
        code: 'ENROLMENT_COHORT_NOT_CURRENT',
        policy_version: `${ENROLMENT_BATCH_POLICY_VERSION}:${POLICY}`,
      },
    });
    expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
    expect(tx.students.create).not.toHaveBeenCalled();
  });

  it('policy revocation affects only that item; later items continue and persist their current version', async () => {
    const first = itemTx();
    const refused = itemTx();
    const last = itemTx();
    refused.enrolment_prerequisite_policy_versions.findFirst.mockResolvedValue(
      null,
    );
    const queue = [first, refused, last];
    jest
      .mocked(runEnrollmentSerializableTransaction)
      .mockImplementation(async (_prisma, run) => {
        const next = queue.shift();
        if (!next) throw new Error('Unexpected transaction');
        return run(asTx(next));
      });
    const failureTx = itemTx();
    const prisma = {
      learner_batch_items: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { item_index: 0 },
            { item_index: 1 },
            { item_index: 2 },
          ]),
      },
      $transaction: jest.fn(async (run: (tx: object) => Promise<void>) =>
        run(failureTx),
      ),
    };
    const processed = await runLearnerBatchChunk(asPrisma(prisma), context, {
      commitItem: (tx, index) => commitEnrolmentBatchItem(tx, context, index),
      failure: enrolmentBatchFailure,
    });
    expect(processed).toBe(3);
    expect(runEnrollmentSerializableTransaction).toHaveBeenCalledTimes(3);
    expect(first.enrolment_memberships.create).toHaveBeenCalledTimes(1);
    expect(refused.enrolment_memberships.create).not.toHaveBeenCalled();
    expect(refused.students.create).not.toHaveBeenCalled();
    expect(last.enrolment_memberships.create).toHaveBeenCalledTimes(1);
    expect(last.students.create).not.toHaveBeenCalled();
    expect(failureTx.learner_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ item_index: 1, outcome: 'pending' }),
        data: expect.objectContaining({
          outcome: 'conflicted',
          error_code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED',
          policy_version: `${ENROLMENT_BATCH_POLICY_VERSION}:unconfigured`,
        }),
      }),
    );
    expect(last.learner_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          outcome: 'committed',
          policy_version: `${ENROLMENT_BATCH_POLICY_VERSION}:${POLICY}`,
        }),
      }),
    );
  });
});
