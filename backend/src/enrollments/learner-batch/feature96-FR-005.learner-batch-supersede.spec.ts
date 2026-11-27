import { appendLearnerBatchSupersession } from './learner-batch-supersede.helper';
import {
  ACTOR,
  BATCH,
  INTENT,
  SCHOOL,
  TENANT,
} from './learner-batch.spec-helper';

jest.mock('../enrollment-batch-withdraw.helper', () => ({
  batchWithdrawActiveEnrollments: jest.fn(),
}));
import { batchWithdrawActiveEnrollments } from '../enrollment-batch-withdraw.helper';

const actor = { tenantId: TENANT, actorId: ACTOR };
const batch = {
  id: BATCH,
  organization_id: SCHOOL,
  tenant_id: TENANT,
} as never;

function txFor(
  item: Record<string, unknown> | null,
  previous: Record<string, unknown> | null = null,
) {
  return {
    learner_batch_items: {
      findFirst: jest.fn().mockResolvedValue(item),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    learner_batch_item_supersessions: {
      findFirst: jest.fn().mockResolvedValue(previous),
      create: jest.fn(({ data }) => Promise.resolve({ id: 's-1', ...data })),
    },
    student_enrollments: {
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

const committed = {
  item_index: 0,
  outcome: 'committed',
  enrollment_id: 'enr-1',
};

describe('Feature 96 FR-005 (BP-BLUEPRINT-0472-001): corrections append a reasoned superseding outcome; history is never rewritten', () => {
  beforeEach(() => jest.clearAllMocks());

  it('a correction withdraws the committed membership (withdraw then re-enrol) and appends, never updating the item', async () => {
    (batchWithdrawActiveEnrollments as jest.Mock).mockResolvedValue([
      { enrollmentId: 'enr-1', success: true },
    ]);
    const tx = txFor(committed);
    const result = await appendLearnerBatchSupersession(
      tx as never,
      {} as never,
      actor,
      batch,
      0,
      {
        intent_id: INTENT,
        kind: 'correction',
        reason_class: 'wrong_learner',
        outcome: 'withdrawn',
      },
    );
    expect(result).toMatchObject({
      sequence: 1,
      prior_outcome: 'committed',
      outcome: 'withdrawn',
      withdrawn_enrollment_id: 'enr-1',
    });
    expect(tx.learner_batch_items.update).not.toHaveBeenCalled();
    expect(tx.learner_batch_items.updateMany).not.toHaveBeenCalled();
    expect(tx.student_enrollments.delete).not.toHaveBeenCalled();
  });

  it('appends with the next sequence after earlier supersessions', async () => {
    const tx = txFor(
      { item_index: 0, outcome: 'rejected', enrollment_id: null },
      { sequence: 2, outcome: 'resubmission_required' },
    );
    const result = await appendLearnerBatchSupersession(
      tx as never,
      {} as never,
      actor,
      batch,
      0,
      {
        intent_id: INTENT,
        kind: 'appeal',
        reason_class: 'appeal_decision',
        outcome: 'upheld',
      },
    );
    expect(result.sequence).toBe(3);
    expect(batchWithdrawActiveEnrollments).not.toHaveBeenCalled();
  });

  it('refuses to withdraw an item that never committed', async () => {
    const tx = txFor({
      item_index: 0,
      outcome: 'rejected',
      enrollment_id: null,
    });
    await expect(
      appendLearnerBatchSupersession(
        tx as never,
        {} as never,
        actor,
        batch,
        0,
        {
          intent_id: INTENT,
          kind: 'correction',
          reason_class: 'wrong_learner',
          outcome: 'withdrawn',
        },
      ),
    ).rejects.toMatchObject({ code: 'ENROLMENT.BATCH.ITEM_NOT_SUPERSEDABLE' });
    expect(tx.learner_batch_item_supersessions.create).not.toHaveBeenCalled();
  });

  it('refuses a pending item', async () => {
    const tx = txFor({
      item_index: 0,
      outcome: 'pending',
      enrollment_id: null,
    });
    await expect(
      appendLearnerBatchSupersession(
        tx as never,
        {} as never,
        actor,
        batch,
        0,
        {
          intent_id: INTENT,
          kind: 'exception',
          reason_class: 'policy_exception',
          outcome: 'resubmission_required',
        },
      ),
    ).rejects.toMatchObject({ code: 'ENROLMENT.BATCH.ITEM_NOT_SUPERSEDABLE' });
  });
});
