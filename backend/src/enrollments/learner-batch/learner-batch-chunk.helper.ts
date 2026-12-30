import { ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { runEnrollmentSerializableTransaction } from '../enrollment-serializable-transaction';
import { assertPublishedPrerequisitePolicy } from '../../enrolment-create/enrolment-prerequisite-policy.helper';
import {
  LEARNER_BATCH_CHUNK_SIZE,
  LEARNER_BATCH_ITEM_CODES,
  LEARNER_BATCH_OUTCOMES,
} from './learner-batch.constants';
import {
  commitLearnerBatchItem,
  LearnerBatchLeaseLostError,
  type LearnerBatchItemContext,
} from './learner-batch-item-commit.helper';
import { markLearnerBatchItemFailure } from './learner-batch-item-record.helper';

const logger = new Logger('LearnerBatchChunk');

/**
 * Apply up to one chunk (<= 100) of pending items, oldest first, each in its
 * own Serializable transaction (FR-003). An item's failure is recorded on that
 * item only and the loop continues (FR-002: a learner fails alone). Losing the
 * lease (cancel, or reclaim after expiry) stops the chunk without touching the
 * remaining items. Logs carry ids and classes only.
 */
export async function runLearnerBatchChunk(
  prisma: PrismaService,
  ctx: LearnerBatchItemContext,
  execution?: {
    commitItem: (
      tx: Prisma.TransactionClient,
      index: number,
    ) => Promise<string | null>;
    failure: (error: unknown) => {
      outcome: string;
      code: string;
      policyVersion?: string;
      capacitySnapshot?: Prisma.InputJsonValue | null;
    };
  },
): Promise<number> {
  // Same published-policy gate as single enrolment: refuses the whole request
  // before any item is applied (no effect, lease released by the caller).
  if (!execution)
    await assertPublishedPrerequisitePolicy(
      prisma,
      ctx.tenantId,
      ctx.organizationId,
    );
  const pending = await prisma.learner_batch_items.findMany({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      batch_id: ctx.batchId,
      outcome: LEARNER_BATCH_OUTCOMES.PENDING,
    },
    orderBy: { item_index: 'asc' },
    select: { item_index: true },
    take: LEARNER_BATCH_CHUNK_SIZE,
  });
  let processed = 0;
  for (const { item_index } of pending) {
    try {
      await runEnrollmentSerializableTransaction(prisma, (tx) =>
        execution
          ? execution.commitItem(tx, item_index)
          : commitLearnerBatchItem(tx, ctx, item_index),
      );
      processed += 1;
    } catch (error) {
      if (error instanceof LearnerBatchLeaseLostError) break;
      // Rolled back for certain: Serializable contention or a unique-key race
      // (e.g. a concurrent single enrolment took the learner number).
      const contention =
        error instanceof ConflictException ||
        (error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002');
      logger.warn(
        `learner batch item failed batch_id=${ctx.batchId} item_index=${item_index} class=${
          contention ? 'contention' : 'unknown'
        }`,
      );
      await markLearnerBatchItemFailure(
        prisma,
        execution
          ? { ...ctx, policyVersion: execution.failure(error).policyVersion }
          : ctx,
        item_index,
        execution
          ? execution.failure(error).outcome
          : contention
            ? LEARNER_BATCH_OUTCOMES.CONFLICTED
            : LEARNER_BATCH_OUTCOMES.INDETERMINATE,
        execution
          ? execution.failure(error).code
          : contention
            ? LEARNER_BATCH_ITEM_CODES.CONTENTION
            : LEARNER_BATCH_ITEM_CODES.OUTCOME_UNKNOWN,
        execution?.failure(error).capacitySnapshot,
      );
      processed += 1;
    }
  }
  return processed;
}
