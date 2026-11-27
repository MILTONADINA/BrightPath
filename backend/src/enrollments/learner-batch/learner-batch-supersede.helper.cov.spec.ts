jest.mock('../enrollment-batch-withdraw.helper', () => ({
  batchWithdrawActiveEnrollments: jest.fn(),
}));
jest.mock('./learner-batch-audit.helper', () => ({
  writeLearnerBatchAudit: jest.fn().mockResolvedValue(undefined),
}));

import { ErrorCode } from '../../common/errors/error-codes';
import { batchWithdrawActiveEnrollments } from '../enrollment-batch-withdraw.helper';
import { writeLearnerBatchAudit } from './learner-batch-audit.helper';
import { LEARNER_BATCH_OUTCOMES } from './learner-batch.constants';
import { appendLearnerBatchSupersession } from './learner-batch-supersede.helper';

const ACTOR = { tenantId: 'ten-1', actorId: 'act-1' } as never;
const BATCH = { id: 'batch-1', organization_id: 'org-1' } as never;
const SCOPE = {
  tenant_id: 'ten-1',
  organization_id: 'org-1',
  batch_id: 'batch-1',
};
const AUDIT = {} as never;

const dto = (over: Record<string, unknown> = {}) =>
  ({
    kind: 'correction',
    reason_class: 'data_error',
    outcome: 'withdrawn',
    intent_id: 'i1',
    ...over,
  }) as never;
const item = (over: Record<string, unknown> = {}) => ({
  outcome: LEARNER_BATCH_OUTCOMES.COMMITTED,
  enrollment_id: 'enr-1',
  ...over,
});

function build(i: unknown, previous: unknown = null) {
  return {
    learner_batch_items: { findFirst: jest.fn().mockResolvedValue(i) },
    learner_batch_item_supersessions: {
      findFirst: jest.fn().mockResolvedValue(previous),
      create: jest
        .fn()
        .mockImplementation(async ({ data }) => ({ id: 'sup-1', ...data })),
    },
  };
}

const refusal = (tx: unknown, d: unknown) =>
  appendLearnerBatchSupersession(
    tx as never,
    AUDIT,
    ACTOR,
    BATCH,
    4,
    d as never,
  ).catch((e) => e);

describe('appendLearnerBatchSupersession refusals and paths', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses an unknown item, scoped to tenant, school and batch', async () => {
    const tx = build(null);
    const err = await refusal(tx, dto());
    expect(err.code).toBe(ErrorCode.ENROLMENT_BATCH_ITEM_NOT_SUPERSEDABLE);
    expect(tx.learner_batch_items.findFirst).toHaveBeenCalledWith({
      where: { ...SCOPE, item_index: 4 },
    });
  });

  it('refuses an undecided (pending) item', async () => {
    const err = await refusal(
      build(item({ outcome: LEARNER_BATCH_OUTCOMES.PENDING })),
      dto(),
    );
    expect(err.code).toBe(ErrorCode.ENROLMENT_BATCH_ITEM_NOT_SUPERSEDABLE);
  });

  it('refuses an item whose membership was already withdrawn', async () => {
    const tx = build(item(), { outcome: 'withdrawn', sequence: 1 });
    const err = await refusal(tx, dto());
    expect(err.code).toBe(ErrorCode.ENROLMENT_BATCH_ITEM_NOT_SUPERSEDABLE);
    expect(batchWithdrawActiveEnrollments).not.toHaveBeenCalled();
  });

  it('only a committed correction may withdraw', async () => {
    for (const [i, d] of [
      [item(), dto({ kind: 'reversal' })],
      [item({ outcome: LEARNER_BATCH_OUTCOMES.PENDING + 'x' }), dto()],
      [item({ enrollment_id: null }), dto()],
    ] as const) {
      const err = await refusal(build(i), d);
      expect(err.code).toBe(ErrorCode.ENROLMENT_BATCH_ITEM_NOT_SUPERSEDABLE);
    }
    expect(batchWithdrawActiveEnrollments).not.toHaveBeenCalled();
  });

  it('refuses when the membership is no longer active', async () => {
    (batchWithdrawActiveEnrollments as jest.Mock).mockResolvedValue([
      { success: false },
    ]);
    const tx = build(item());
    const err = await refusal(tx, dto());
    expect(err.code).toBe(ErrorCode.ENROLMENT_BATCH_ITEM_NOT_SUPERSEDABLE);
    expect(tx.learner_batch_item_supersessions.create).not.toHaveBeenCalled();
  });

  it('withdraws the committed membership, appends the next sequence and audits', async () => {
    (batchWithdrawActiveEnrollments as jest.Mock).mockResolvedValue([
      { success: true },
    ]);
    const tx = build(item(), { outcome: 'corrected', sequence: 2 });
    const out = await appendLearnerBatchSupersession(
      tx as never,
      AUDIT,
      ACTOR,
      BATCH,
      4,
      dto(),
    );
    expect(batchWithdrawActiveEnrollments).toHaveBeenCalledWith(
      tx,
      'ten-1',
      ['enr-1'],
      'learner_batch_correction:data_error',
      AUDIT,
      'act-1',
    );
    expect(
      tx.learner_batch_item_supersessions.create.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({
        ...SCOPE,
        item_index: 4,
        sequence: 3,
        prior_outcome: 'corrected',
        withdrawn_enrollment_id: 'enr-1',
      }),
    );
    expect(writeLearnerBatchAudit).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'learner_batch.item_superseded',
        tenantId: 'ten-1',
      }),
    );
    expect(out).toEqual(
      expect.objectContaining({
        supersession_id: 'sup-1',
        sequence: 3,
        withdrawn_enrollment_id: 'enr-1',
      }),
    );
  });

  it('a non-withdrawal supersession starts at sequence 1 against the item outcome', async () => {
    const tx = build(item());
    const out = await appendLearnerBatchSupersession(
      tx as never,
      AUDIT,
      ACTOR,
      BATCH,
      4,
      dto({ outcome: 'committed', kind: 'reversal' }),
    );
    expect(out.sequence).toBe(1);
    expect(out.prior_outcome).toBe(LEARNER_BATCH_OUTCOMES.COMMITTED);
    expect(out.withdrawn_enrollment_id).toBeNull();
    expect(batchWithdrawActiveEnrollments).not.toHaveBeenCalled();
  });
});
