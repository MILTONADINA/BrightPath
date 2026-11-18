import { PrismaService } from '../../prisma/prisma.service';
import {
  LEARNER_BATCH_COMMITTABLE_STATES,
  LEARNER_BATCH_STATES,
} from './learner-batch.constants';
import { writeLearnerBatchAudit } from './learner-batch-audit.helper';
import type {
  LearnerBatchActor,
  LearnerBatchRow,
} from './learner-batch-scope.helper';

/**
 * Cancel stops further items: the state flips to `cancelled` and the lease is
 * cleared, so an in-flight worker loses its lease at its next item and stops.
 * Committed items remain (never rolled back); pending items stay pending and
 * are reported as such. Idempotent: an already-cancelled or finished batch is
 * answered with its stored state and no new audit row.
 */
export async function cancelLearnerBatch(
  prisma: PrismaService,
  actor: LearnerBatchActor,
  batch: LearnerBatchRow,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const now = new Date();
    const cancelled = await tx.learner_batches.updateMany({
      where: {
        id: batch.id,
        tenant_id: actor.tenantId,
        organization_id: batch.organization_id,
        state: { in: [...LEARNER_BATCH_COMMITTABLE_STATES] },
      },
      data: {
        state: LEARNER_BATCH_STATES.CANCELLED,
        lease_owner: null,
        lease_expires_at: null,
        cancelled_at: now,
        updated_at: now,
      },
    });
    if (cancelled.count !== 1) return;
    await writeLearnerBatchAudit(tx, {
      tenantId: actor.tenantId,
      organizationId: batch.organization_id,
      actorId: actor.actorId,
      batchId: batch.id,
      action: 'learner_batch.cancelled',
      details: { state: LEARNER_BATCH_STATES.CANCELLED },
    });
  });
}
