import { schoolCapabilityGrants } from '../../auth/role-grants/school-capability-grants.helper';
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
  TENANT,
  POLICY,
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

describe('feature-96 FR-007 bulk prerequisite membership assertions on row 55', () => {
  it.each([null, { id: POLICY, configuration: { prerequisite_kinds: [] } }])(
    'a missing or empty policy refuses the item before any membership, learner or prerequisite effect',
    async (policy) => {
      const tx = itemTx();
      tx.enrolment_prerequisite_policy_versions.findFirst.mockResolvedValue(
        policy,
      );
      await expect(
        commitEnrolmentBatchItem(asTx(tx), context, 0),
      ).rejects.toMatchObject({
        response: { code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED' },
      });
      expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
      expect(tx.students.create).not.toHaveBeenCalled();
      expect(
        tx.enrolment_prerequisite_records.updateMany,
      ).not.toHaveBeenCalled();
      expect(
        tx.enrolment_prerequisite_policy_versions.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'published',
        },
        select: { id: true, configuration: true },
      });
    },
  );

  it('refuses one withdrawn learner as conflicted while the other existing learners each receive exactly one membership', async () => {
    const first = itemTx();
    const refused = itemTx();
    const last = itemTx();
    refused.students.findFirst.mockResolvedValue({
      id: 'known',
      current_status: 'withdrawn',
    });
    const queue = [first, refused, last];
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
    expect(first.learner_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ outcome: 'committed' }),
      }),
    );
    expect(failureTx.learner_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ item_index: 1 }),
        data: expect.objectContaining({
          outcome: 'conflicted',
          error_code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED',
          policy_version: `${ENROLMENT_BATCH_POLICY_VERSION}:${POLICY}`,
        }),
      }),
    );
    expect(refused.enrolment_memberships.create).not.toHaveBeenCalled();
    expect(last.learner_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ outcome: 'committed' }),
      }),
    );
    expect(first.enrolment_memberships.create).toHaveBeenCalledTimes(1);
    expect(last.enrolment_memberships.create).toHaveBeenCalledTimes(1);
    for (const tx of [first, refused, last])
      expect(tx.students.create).not.toHaveBeenCalled();
  });
});
