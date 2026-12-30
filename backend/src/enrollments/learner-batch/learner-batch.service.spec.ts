import { Prisma } from '@prisma/client';
import { LearnerBatchService } from './learner-batch.service';
import * as scope from './learner-batch-scope.helper';
import * as lease from './learner-batch-lease.helper';
import * as chunk from './learner-batch-chunk.helper';
import * as validate from './learner-batch-validate.helper';
import * as cancel from './learner-batch-cancel.helper';
import * as bulk from '../enrollment-bulk-capacity-guard';
import {
  ACTOR,
  BATCH,
  INTENT,
  SCHOOL,
  TENANT,
  YEAR,
  rosterItem,
} from './learner-batch.spec-helper';

jest.mock('./learner-batch-scope.helper', () => ({
  ...jest.requireActual('./learner-batch-scope.helper'),
  assertLearnerBatchAuthority: jest.fn(),
  loadScopedLearnerBatch: jest.fn(),
}));
jest.mock('./learner-batch-lease.helper');
jest.mock('./learner-batch-chunk.helper');
jest.mock('./learner-batch-validate.helper', () => ({
  ...jest.requireActual('./learner-batch-validate.helper'),
  validateLearnerBatchItems: jest.fn(),
}));
jest.mock('./learner-batch-cancel.helper');
jest.mock('../enrollment-bulk-capacity-guard');
jest.mock('./learner-batch-create.helper', () => ({
  ...jest.requireActual('./learner-batch-create.helper'),
  persistValidatedLearnerBatch: jest.fn(),
}));
import * as create from './learner-batch-create.helper';

const actor = { tenantId: TENANT, actorId: ACTOR };
const dto = {
  intent_id: INTENT,
  organization_id: SCHOOL,
  academic_year_id: YEAR,
  items: [rosterItem(1)],
} as never;

const batchRow = (over: Record<string, unknown> = {}) => ({
  id: BATCH,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  academic_year_id: YEAR,
  intent_id: INTENT,
  state: 'validated',
  total_items: 1,
  next_item_index: 0,
  pending_count: 1,
  committed_count: 0,
  rejected_count: 0,
  conflicted_count: 0,
  indeterminate_count: 0,
  skipped_duplicate_count: 0,
  contract_version: 2,
  request_fingerprint: create.learnerBatchFingerprint(dto),
  ...over,
});

const uniqueError = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

describe('LearnerBatchService', () => {
  let prisma: {
    learner_batches: { findFirst: jest.Mock };
    $transaction: jest.Mock;
  };
  let service: LearnerBatchService;

  beforeEach(() => {
    jest.resetAllMocks();
    prisma = {
      learner_batches: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((run: (tx: unknown) => unknown) => run('tx')),
    };
    service = new LearnerBatchService(prisma as never);
    (validate.validateLearnerBatchItems as jest.Mock).mockResolvedValue([]);
    (create.persistValidatedLearnerBatch as jest.Mock).mockResolvedValue(
      batchRow(),
    );
  });

  describe('create', () => {
    it('checks authority, validates in the batch school/year, persists and returns the summary', async () => {
      const out = await service.create(actor, dto, 'hdr-key');
      expect(scope.assertLearnerBatchAuthority).toHaveBeenCalledWith(
        prisma,
        actor,
        SCHOOL,
      );
      expect(validate.validateLearnerBatchItems).toHaveBeenCalledWith(
        prisma,
        {
          tenantId: TENANT,
          organizationId: SCHOOL,
          academicYearId: YEAR,
          learnerOnly: true,
        },
        (dto as { items: unknown }).items,
      );
      expect(create.persistValidatedLearnerBatch).toHaveBeenCalledWith(
        'tx',
        actor,
        dto,
        [],
        {
          idempotencyKey: create.learnerBatchIdempotencyKey(INTENT, 'hdr-key'),
          fingerprint: create.learnerBatchFingerprint(dto),
        },
      );
      expect(out).toMatchObject({ batch_id: BATCH, state: 'validated' });
      expect(
        prisma.learner_batches.findFirst.mock.calls[0][0].where,
      ).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    });

    it('stops before reading anything when authority is refused', async () => {
      (scope.assertLearnerBatchAuthority as jest.Mock).mockRejectedValue(
        new Error('forbidden'),
      );
      await expect(service.create(actor, dto)).rejects.toThrow('forbidden');
      expect(prisma.learner_batches.findFirst).not.toHaveBeenCalled();
    });

    it('replays an identical request from the stored batch without validating again', async () => {
      prisma.learner_batches.findFirst.mockResolvedValue(batchRow());
      const out = await service.create(actor, dto);
      expect(out.batch_id).toBe(BATCH);
      expect(validate.validateLearnerBatchItems).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects a replay whose content differs (idempotency mismatch)', async () => {
      prisma.learner_batches.findFirst.mockResolvedValue(
        batchRow({ request_fingerprint: 'other' }),
      );
      await expect(service.create(actor, dto)).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
    });

    it('answers a lost unique race with the winner, or a mismatch when the winner differs', async () => {
      prisma.$transaction.mockRejectedValue(uniqueError());
      prisma.learner_batches.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(batchRow());
      await expect(service.create(actor, dto)).resolves.toMatchObject({
        batch_id: BATCH,
      });

      prisma.learner_batches.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(batchRow({ request_fingerprint: 'other' }));
      await expect(service.create(actor, dto)).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });

      prisma.learner_batches.findFirst.mockResolvedValue(null);
      await expect(service.create(actor, dto)).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
    });

    it('rethrows any non-unique persistence failure', async () => {
      prisma.$transaction.mockRejectedValue(new Error('boom'));
      await expect(service.create(actor, dto)).rejects.toThrow('boom');
    });
  });

  describe('commit', () => {
    const load = (row: unknown) =>
      (scope.loadScopedLearnerBatch as jest.Mock).mockResolvedValue(row);

    beforeEach(() => {
      (lease.claimLearnerBatchLease as jest.Mock).mockResolvedValue('owner-1');
      (lease.releaseLearnerBatchLease as jest.Mock).mockResolvedValue(
        undefined,
      );
      (bulk.resolveBulkEnrollDate as jest.Mock).mockResolvedValue(
        new Date('2026-11-10'),
      );
    });

    it('refuses legacy pending composite intents without effects, but replays terminal legacy receipts', async () => {
      load(batchRow({ contract_version: 1 }));
      await expect(service.commit(actor, BATCH, INTENT)).rejects.toThrow(
        'Legacy composite batch',
      );
      expect(lease.claimLearnerBatchLease).not.toHaveBeenCalled();
      expect(chunk.runLearnerBatchChunk).not.toHaveBeenCalled();
      load(batchRow({ contract_version: 1, state: 'committed' }));
      await expect(service.commit(actor, BATCH, INTENT)).resolves.toMatchObject(
        { state: 'committed' },
      );
      expect(chunk.runLearnerBatchChunk).not.toHaveBeenCalled();
    });

    it('rejects a different intent id before touching the lease', async () => {
      load(batchRow());
      await expect(
        service.commit(actor, BATCH, 'other-intent'),
      ).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
      expect(lease.claimLearnerBatchLease).not.toHaveBeenCalled();
    });

    it('refuses without a published policy before the lease is claimed (batch stays validated)', async () => {
      load(batchRow());
      (lease.assertBatchPolicy as jest.Mock).mockRejectedValue(
        new Error('ENROLMENT_PREREQUISITE_NOT_CONFIGURED'),
      );
      await expect(service.commit(actor, BATCH, INTENT)).rejects.toThrow(
        'ENROLMENT_PREREQUISITE_NOT_CONFIGURED',
      );
      expect(lease.claimLearnerBatchLease).not.toHaveBeenCalled();
      expect(chunk.runLearnerBatchChunk).not.toHaveBeenCalled();
    });

    it.each(['committed', 'completed_with_failures'])(
      'returns the stored state of a %s batch and never re-applies items',
      async (state) => {
        load(batchRow({ state }));
        const out = await service.commit(actor, BATCH, INTENT);
        expect(out.state).toBe(state);
        expect(lease.claimLearnerBatchLease).not.toHaveBeenCalled();
        expect(chunk.runLearnerBatchChunk).not.toHaveBeenCalled();
      },
    );

    it('refuses to commit a cancelled batch', async () => {
      load(batchRow({ state: 'cancelled' }));
      await expect(service.commit(actor, BATCH, INTENT)).rejects.toMatchObject({
        code: 'ENROLMENT.BATCH.NOT_COMMITTABLE',
      });
    });

    it('claims, re-checks authority, runs one chunk, finalizes, releases and returns fresh state', async () => {
      load(batchRow());
      const order: string[] = [];
      (lease.claimLearnerBatchLease as jest.Mock).mockImplementation(
        async () => (order.push('claim'), 'owner-1'),
      );
      (scope.assertLearnerBatchAuthority as jest.Mock).mockImplementation(
        async () => void order.push('auth'),
      );
      (chunk.runLearnerBatchChunk as jest.Mock).mockImplementation(
        async () => void order.push('chunk'),
      );
      (lease.finalizeLearnerBatch as jest.Mock).mockImplementation(
        async () => void order.push('finalize'),
      );
      (lease.releaseLearnerBatchLease as jest.Mock).mockImplementation(
        async () => void order.push('release'),
      );
      const out = await service.commit(actor, BATCH, INTENT);
      expect(order).toEqual(['claim', 'auth', 'chunk', 'finalize', 'release']);
      const key = { tenantId: TENANT, organizationId: SCHOOL, batchId: BATCH };
      expect(chunk.runLearnerBatchChunk).toHaveBeenCalledWith(
        prisma,
        expect.objectContaining({
          ...key,
          academicYearId: YEAR,
          leaseOwner: 'owner-1',
          actorId: ACTOR,
        }),
      );
      expect(lease.finalizeLearnerBatch).toHaveBeenCalledWith(
        prisma,
        key,
        'owner-1',
        ACTOR,
      );
      expect(out.batch_id).toBe(BATCH);
    });

    it('revoked access mid-flow: no chunk runs but the lease is still released', async () => {
      load(batchRow());
      (scope.assertLearnerBatchAuthority as jest.Mock).mockRejectedValue(
        new Error('revoked'),
      );
      await expect(service.commit(actor, BATCH, INTENT)).rejects.toThrow(
        'revoked',
      );
      expect(chunk.runLearnerBatchChunk).not.toHaveBeenCalled();
      expect(lease.releaseLearnerBatchLease).toHaveBeenCalled();
    });

    it('a failing lease release is logged without losing the commit result', async () => {
      load(batchRow());
      (lease.releaseLearnerBatchLease as jest.Mock).mockRejectedValue(
        new TypeError('x'),
      );
      const warn = jest
        .spyOn(
          (service as unknown as { logger: { warn: () => void } }).logger,
          'warn',
        )
        .mockImplementation(() => undefined);
      await expect(service.commit(actor, BATCH, INTENT)).resolves.toMatchObject(
        { batch_id: BATCH },
      );
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('TypeError'));
      (lease.releaseLearnerBatchLease as jest.Mock).mockRejectedValue('weird');
      await service.commit(actor, BATCH, INTENT);
      expect(warn).toHaveBeenLastCalledWith(expect.stringContaining('unknown'));
    });
  });

  describe('get / items / cancel', () => {
    it('get returns the scoped batch summary', async () => {
      (scope.loadScopedLearnerBatch as jest.Mock).mockResolvedValue(batchRow());
      await expect(service.get(actor, BATCH)).resolves.toMatchObject({
        batch_id: BATCH,
      });
      expect(scope.loadScopedLearnerBatch).toHaveBeenCalledWith(
        prisma,
        actor,
        BATCH,
      );
    });

    it('items pages through the scoped batch only', async () => {
      (scope.loadScopedLearnerBatch as jest.Mock).mockResolvedValue(batchRow());
      const prismaItems = prisma as unknown as Record<string, unknown>;
      prismaItems.learner_batch_items = {
        findMany: jest.fn().mockResolvedValue([]),
      };
      prismaItems.learner_batch_item_supersessions = { findMany: jest.fn() };
      await expect(
        service.items(actor, BATCH, { limit: 10 }),
      ).resolves.toMatchObject({
        data: [],
        meta: { limit: 10 },
      });
    });

    it('cancel requires the matching intent and then returns fresh state', async () => {
      (scope.loadScopedLearnerBatch as jest.Mock).mockResolvedValue(batchRow());
      await expect(service.cancel(actor, BATCH, 'other')).rejects.toMatchObject(
        {
          response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
        },
      );
      expect(cancel.cancelLearnerBatch).not.toHaveBeenCalled();
      await expect(service.cancel(actor, BATCH, INTENT)).resolves.toMatchObject(
        { batch_id: BATCH },
      );
      expect(cancel.cancelLearnerBatch).toHaveBeenCalledWith(
        prisma,
        actor,
        expect.objectContaining({ id: BATCH }),
      );
    });
  });
});
