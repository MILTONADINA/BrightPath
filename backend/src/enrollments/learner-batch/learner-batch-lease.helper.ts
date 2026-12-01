import { randomUUID } from 'crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  LEARNER_BATCH_COMMITTABLE_STATES,
  LEARNER_BATCH_LEASE_MS,
  LEARNER_BATCH_STATES,
} from './learner-batch.constants';
import { writeLearnerBatchAudit } from './learner-batch-audit.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { assertPublishedPrerequisitePolicy } from '../../enrolment-create/enrolment-prerequisite-policy.helper';

export interface LearnerBatchKey {
  tenantId: string;
  organizationId: string;
  batchId: string;
}

/**
 * Refuse a commit before the lease is claimed (the claim moves the batch to
 * `processing`): the same published-policy gate the chunk applies, so a refused
 * commit leaves the batch as it was validated (PROFILE-R2 answer 2).
 */
export async function assertBatchPolicy(
  prisma: PrismaService,
  key: Pick<LearnerBatchKey, 'tenantId' | 'organizationId'>,
): Promise<void> {
  await assertPublishedPrerequisitePolicy(
    prisma,
    key.tenantId,
    key.organizationId,
  );
}

/**
 * Claim (or reclaim after expiry) the commit lease. One worker at a time owns
 * a batch; a crashed worker's lease expires and the next commit call resumes
 * from the first non-terminal item ("Worker crash mid-batch" recovery). Lease
 * expiry is compared against database time, never client time.
 */
export async function claimLearnerBatchLease(
  prisma: Pick<PrismaClient, 'learner_batches'>,
  key: LearnerBatchKey,
): Promise<string> {
  const owner = randomUUID();
  const now = new Date();
  const claimed = await prisma.learner_batches.updateMany({
    where: {
      id: key.batchId,
      tenant_id: key.tenantId,
      organization_id: key.organizationId,
      state: { in: [...LEARNER_BATCH_COMMITTABLE_STATES] },
      OR: [{ lease_owner: null }, { lease_expires_at: { lt: now } }],
    },
    data: {
      state: LEARNER_BATCH_STATES.PROCESSING,
      lease_owner: owner,
      lease_expires_at: new Date(now.getTime() + LEARNER_BATCH_LEASE_MS),
      updated_at: now,
    },
  });
  if (claimed.count !== 1) {
    throw new DomainException(
      ErrorCode.ENROLMENT_BATCH_NOT_COMMITTABLE,
      'The batch is being processed, finished or cancelled; reload its state',
    );
  }
  return owner;
}

/** Release the lease without changing state (more items remain). */
export async function releaseLearnerBatchLease(
  prisma: Pick<PrismaClient, 'learner_batches'>,
  key: LearnerBatchKey,
  owner: string,
): Promise<void> {
  await prisma.learner_batches.updateMany({
    where: {
      id: key.batchId,
      tenant_id: key.tenantId,
      organization_id: key.organizationId,
      lease_owner: owner,
    },
    data: { lease_owner: null, lease_expires_at: null, updated_at: new Date() },
  });
}

/**
 * FR-002: once no item is pending, the aggregate is `committed` only if every
 * item committed; otherwise `completed_with_failures`. Committed items are
 * never rolled back or hidden by a failure elsewhere in the batch.
 */
export async function finalizeLearnerBatch(
  prisma: Pick<PrismaClient, '$transaction'>,
  key: LearnerBatchKey,
  owner: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const batch = await tx.learner_batches.findFirst({
      where: {
        id: key.batchId,
        tenant_id: key.tenantId,
        organization_id: key.organizationId,
        lease_owner: owner,
        state: LEARNER_BATCH_STATES.PROCESSING,
        pending_count: 0,
      },
    });
    if (!batch) return;
    const state =
      batch.committed_count === batch.total_items
        ? LEARNER_BATCH_STATES.COMMITTED
        : LEARNER_BATCH_STATES.COMPLETED_WITH_FAILURES;
    const now = new Date();
    await tx.learner_batches.updateMany({
      where: {
        id: batch.id,
        tenant_id: key.tenantId,
        organization_id: key.organizationId,
        lease_owner: owner,
      },
      data: {
        state,
        lease_owner: null,
        lease_expires_at: null,
        completed_at: now,
        updated_at: now,
      },
    });
    await writeLearnerBatchAudit(tx, {
      ...key,
      actorId,
      action:
        state === LEARNER_BATCH_STATES.COMMITTED
          ? 'learner_batch.committed'
          : 'learner_batch.completed_with_failures',
      details: {
        state,
        total_items: batch.total_items,
        committed: batch.committed_count,
        rejected: batch.rejected_count,
        conflicted: batch.conflicted_count,
        indeterminate: batch.indeterminate_count,
        skipped_duplicate: batch.skipped_duplicate_count,
      },
    });
  });
}
