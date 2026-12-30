import { LearnerBatchSupersedeService } from './learner-batch-supersede.service';
import * as scope from './learner-batch-scope.helper';
import * as helper from './learner-batch-supersede.helper';
import * as txRunner from '../enrollment-serializable-transaction';
import {
  ACTOR,
  BATCH,
  INTENT,
  SCHOOL,
  TENANT,
} from './learner-batch.spec-helper';

jest.mock('./learner-batch-scope.helper');
jest.mock('./learner-batch-supersede.helper');
jest.mock('../enrollment-serializable-transaction');

const actor = { tenantId: TENANT, actorId: ACTOR };
const dto = {
  intent_id: INTENT,
  kind: 'correction',
  reason_class: 'data_entry',
  outcome: 'withdrawn',
} as never;
const stored = (over: Record<string, unknown> = {}) => ({
  batch_id: BATCH,
  item_index: 4,
  kind: 'correction',
  reason_class: 'data_entry',
  outcome: 'withdrawn',
  ...over,
});

describe('LearnerBatchSupersedeService', () => {
  let prisma: { learner_batch_item_supersessions: { findFirst: jest.Mock } };
  let audit: object;
  let service: LearnerBatchSupersedeService;

  beforeEach(() => {
    jest.resetAllMocks();
    prisma = {
      learner_batch_item_supersessions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    audit = {};
    service = new LearnerBatchSupersedeService(prisma as never, audit as never);
    (scope.loadScopedLearnerBatch as jest.Mock).mockResolvedValue({
      id: BATCH,
      organization_id: SCHOOL,
    });
    (helper.toSupersession as jest.Mock).mockImplementation((r) => ({
      mapped: r,
    }));
  });

  it('looks up the replay by tenant, school and intent', async () => {
    (
      txRunner.runEnrollmentSerializableTransaction as jest.Mock
    ).mockResolvedValue('done');
    await service.supersede(actor, BATCH, 4, dto);
    expect(
      prisma.learner_batch_item_supersessions.findFirst,
    ).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, organization_id: SCHOOL, intent_id: INTENT },
    });
  });

  it('appends inside a Serializable transaction when the intent is new', async () => {
    (
      txRunner.runEnrollmentSerializableTransaction as jest.Mock
    ).mockImplementation((_p, run) => run('tx'));
    (helper.appendLearnerBatchSupersession as jest.Mock).mockResolvedValue(
      'appended',
    );
    await expect(service.supersede(actor, BATCH, 4, dto)).resolves.toBe(
      'appended',
    );
    expect(helper.appendLearnerBatchSupersession).toHaveBeenCalledWith(
      'tx',
      audit,
      actor,
      expect.objectContaining({ id: BATCH }),
      4,
      dto,
    );
  });

  it('replays an identical intent without a new transaction', async () => {
    prisma.learner_batch_item_supersessions.findFirst.mockResolvedValue(
      stored(),
    );
    await expect(service.supersede(actor, BATCH, 4, dto)).resolves.toEqual({
      mapped: stored(),
    });
    expect(
      txRunner.runEnrollmentSerializableTransaction,
    ).not.toHaveBeenCalled();
  });

  it.each([
    ['batch', { batch_id: 'other' }],
    ['item', { item_index: 5 }],
    ['kind', { kind: 'appeal' }],
    ['reason class', { reason_class: 'other' }],
    ['outcome', { outcome: 'committed' }],
  ])('rejects an intent reused with a different %s', async (_n, over) => {
    prisma.learner_batch_item_supersessions.findFirst.mockResolvedValue(
      stored(over),
    );
    await expect(service.supersede(actor, BATCH, 4, dto)).rejects.toMatchObject(
      {
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      },
    );
    expect(
      txRunner.runEnrollmentSerializableTransaction,
    ).not.toHaveBeenCalled();
  });
});
