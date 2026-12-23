import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { idempotencyFingerprint } from '../../common/idempotency-fingerprint.helper';
import { cancelLearnerBatch } from '../learner-batch/learner-batch-cancel.helper';
import { claimLearnerBatchLease } from '../learner-batch/learner-batch-lease.helper';
import { findLearnerBatchItemPage } from '../learner-batch/learner-batch-read.helper';
import {
  loadScopedLearnerBatch,
  type LearnerBatchRow,
} from '../learner-batch/learner-batch-scope.helper';
import {
  persistEnrolmentBatch,
  validateEnrolmentBatch,
} from './enrolment-batch-create.helper';
import { EnrolmentBatchService } from './enrolment-batch.service';
import {
  actor,
  asPrisma,
  BATCH,
  batchRow,
  context,
  input,
  INTENT,
} from './enrolment-batch.spec-helper';

/**
 * BP-ENROLMENT-BATCH-AC-001: the service's own decisions around the shared
 * batch machinery. A restart with the same intent returns the stored batch and
 * re-applies nothing; a reused intent with different content is refused; a
 * lost race resolves to the winner; a cancelled or foreign-contract batch is
 * never committed; reads and cancel stay inside the enrolment operation.
 */
jest.mock('../learner-batch/learner-batch-scope.helper', () => ({
  ...jest.requireActual('../learner-batch/learner-batch-scope.helper'),
  learnerBatchGrantScope: jest.fn().mockResolvedValue({ kind: 'test-scope' }),
  loadScopedLearnerBatch: jest.fn(),
}));
jest.mock('../../common/organization-scope.helper', () => ({
  ...jest.requireActual('../../common/organization-scope.helper'),
  assertScopeCoversOrganization: jest.fn(),
}));
jest.mock('./enrolment-batch-create.helper', () => ({
  validateEnrolmentBatch: jest.fn(),
  persistEnrolmentBatch: jest.fn(),
}));
jest.mock('../learner-batch/learner-batch-lease.helper', () => ({
  claimLearnerBatchLease: jest.fn(),
  finalizeLearnerBatch: jest.fn(),
  releaseLearnerBatchLease: jest.fn(),
}));
jest.mock('../learner-batch/learner-batch-read.helper', () => ({
  findLearnerBatchItemPage: jest.fn(),
}));
jest.mock('../learner-batch/learner-batch-cancel.helper', () => ({
  cancelLearnerBatch: jest.fn(),
}));

const fingerprint = idempotencyFingerprint('enrolment-batch:v1', {
  organization_id: input.organization_id,
  cohort_version_id: input.cohort_version_id,
  effective_from: input.effective_from,
  items: input.items,
});

function stored(overrides: Partial<LearnerBatchRow> = {}): LearnerBatchRow {
  return {
    ...batchRow(),
    request_fingerprint: fingerprint,
    ...overrides,
  } as LearnerBatchRow;
}

function serviceWith(findFirst: jest.Mock) {
  const transaction = jest.fn((run: (tx: object) => unknown) => run({}));
  const service = new EnrolmentBatchService(
    asPrisma({ learner_batches: { findFirst }, $transaction: transaction }),
    context.audit,
  );
  return { service, transaction };
}

function uniqueViolation(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

describe('BP-ENROLMENT-BATCH-001 service decisions', () => {
  beforeEach(() => {
    jest.mocked(loadScopedLearnerBatch).mockReset();
    jest.mocked(validateEnrolmentBatch).mockReset().mockResolvedValue([]);
    jest.mocked(persistEnrolmentBatch).mockReset();
    jest.mocked(claimLearnerBatchLease).mockReset();
    jest.mocked(findLearnerBatchItemPage).mockReset();
    jest.mocked(cancelLearnerBatch).mockReset();
  });

  describe('validate (create)', () => {
    it('a restart with the same intent and content returns the stored batch and validates or persists nothing', async () => {
      const findFirst = jest.fn().mockResolvedValue(stored());
      const { service, transaction } = serviceWith(findFirst);

      const summary = await service.create(actor, input);

      expect(summary.batch_id).toBe(BATCH);
      expect(summary.operation).toBe('enrolment');
      expect(findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: actor.tenantId,
          organization_id: input.organization_id,
          operation: 'enrolment',
          intent_id: input.intent_id,
        },
      });
      expect(validateEnrolmentBatch).not.toHaveBeenCalled();
      expect(transaction).not.toHaveBeenCalled();
    });

    it('the same intent with different content is refused and persists nothing', async () => {
      const findFirst = jest
        .fn()
        .mockResolvedValue(stored({ request_fingerprint: 'another-request' }));
      const { service, transaction } = serviceWith(findFirst);

      await expect(service.create(actor, input)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(transaction).not.toHaveBeenCalled();
    });

    it('a lost race on the intent resolves to the winner when it stored the same content', async () => {
      const findFirst = jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(stored());
      jest.mocked(persistEnrolmentBatch).mockRejectedValue(uniqueViolation());
      const { service } = serviceWith(findFirst);

      const summary = await service.create(actor, input);

      expect(summary.batch_id).toBe(BATCH);
      expect(findFirst).toHaveBeenCalledTimes(2);
    });

    it('a lost race against different content, or with no winner to read, is refused', async () => {
      jest.mocked(persistEnrolmentBatch).mockRejectedValue(uniqueViolation());
      const different = serviceWith(
        jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(stored({ request_fingerprint: 'another' })),
      );
      await expect(
        different.service.create(actor, input),
      ).rejects.toBeInstanceOf(ConflictException);

      const missing = serviceWith(jest.fn().mockResolvedValue(null));
      await expect(missing.service.create(actor, input)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('a storage failure that is not the intent uniqueness is not turned into a replay', async () => {
      const failure = new Error('connection lost');
      jest.mocked(persistEnrolmentBatch).mockRejectedValue(failure);
      const findFirst = jest.fn().mockResolvedValue(null);
      const { service } = serviceWith(findFirst);

      await expect(service.create(actor, input)).rejects.toBe(failure);
      expect(findFirst).toHaveBeenCalledTimes(1);
    });
  });

  describe('commit', () => {
    const { service } = serviceWith(jest.fn());

    it('another intent cannot commit the batch and no lease is claimed', async () => {
      jest.mocked(loadScopedLearnerBatch).mockResolvedValue(stored());
      await expect(
        service.commit(actor, BATCH, 'another-intent'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(claimLearnerBatchLease).not.toHaveBeenCalled();
    });

    it('a cancelled batch is never committed', async () => {
      jest
        .mocked(loadScopedLearnerBatch)
        .mockResolvedValue(stored({ state: 'cancelled' }));
      await expect(service.commit(actor, BATCH, INTENT)).rejects.toThrow(
        'Batch cancelled',
      );
      expect(claimLearnerBatchLease).not.toHaveBeenCalled();
    });

    it('a batch of another contract, or without its cohort or date, is refused before the lease', async () => {
      for (const broken of [
        stored({ contract_version: 2 }),
        stored({ cohort_version_id: null }),
        stored({ effective_from: null }),
      ]) {
        jest.mocked(loadScopedLearnerBatch).mockResolvedValue(broken);
        await expect(service.commit(actor, BATCH, INTENT)).rejects.toThrow(
          'Invalid enrolment batch contract',
        );
      }
      expect(claimLearnerBatchLease).not.toHaveBeenCalled();
    });
  });

  describe('items and cancel', () => {
    const { service } = serviceWith(jest.fn());

    it('lists items of the scoped enrolment batch only', async () => {
      const batch = stored();
      const page = { items: [], next_after: null };
      jest.mocked(loadScopedLearnerBatch).mockResolvedValue(batch);
      jest.mocked(findLearnerBatchItemPage).mockResolvedValue(page);

      await expect(service.items(actor, BATCH, { limit: 50 })).resolves.toBe(
        page,
      );
      expect(loadScopedLearnerBatch).toHaveBeenCalledWith(
        expect.anything(),
        actor,
        BATCH,
        'enrolment',
      );
      expect(findLearnerBatchItemPage).toHaveBeenCalledWith(
        expect.anything(),
        batch,
        { limit: 50 },
      );
    });

    it('another intent cannot cancel the batch', async () => {
      jest.mocked(loadScopedLearnerBatch).mockResolvedValue(stored());
      await expect(
        service.cancel(actor, BATCH, 'another-intent'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(cancelLearnerBatch).not.toHaveBeenCalled();
    });

    it('its own intent cancels the batch and returns the stored state', async () => {
      const batch = stored();
      jest
        .mocked(loadScopedLearnerBatch)
        .mockResolvedValueOnce(batch)
        .mockResolvedValueOnce(stored({ state: 'cancelled' }));

      const summary = await service.cancel(actor, BATCH, INTENT);

      expect(cancelLearnerBatch).toHaveBeenCalledWith(
        expect.anything(),
        actor,
        batch,
      );
      expect(summary.state).toBe('cancelled');
    });
  });
});
