import { randomUUID } from 'crypto';
import type { Prisma } from '@prisma/client';
import type {
  LearnerBatchItemContext,
  LearnerBatchItemDecision,
} from './learner-batch-item-commit.helper';
import {
  LEARNER_BATCH_ITEM_CODES,
  LEARNER_BATCH_OUTCOMES,
} from './learner-batch.constants';

/** Row 51: the only domain write is a minimum-data learner, never placement. */
export async function decideLearnerOnlyItem(
  tx: Prisma.TransactionClient,
  ctx: LearnerBatchItemContext,
  item: Prisma.learner_batch_itemsGetPayload<object>,
): Promise<LearnerBatchItemDecision> {
  // INV-TENANCY-097: a tenant-wide unique key does not authorize reading a
  // sibling school. The caller's standalone-topology guard also prevents
  // tenant-wide uniqueness collisions from becoming a sibling-number oracle.
  const existing = await tx.students.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      admission_number: item.learner_number,
    },
    select: { id: true },
  });
  const identityComplete = [
    item.learner_number,
    item.first_name,
    item.last_name,
  ].every((value) => typeof value === 'string' && value.trim() !== '');
  if (existing || !identityComplete) {
    return {
      outcome: existing
        ? LEARNER_BATCH_OUTCOMES.CONFLICTED
        : LEARNER_BATCH_OUTCOMES.REJECTED,
      error_code: existing
        ? LEARNER_BATCH_ITEM_CODES.LEARNER_CONFLICT
        : LEARNER_BATCH_ITEM_CODES.FIELDS_REQUIRED,
      capacity_snapshot: null,
      effect_id: null,
      student_id: null,
      enrollment_id: null,
    };
  }
  const learner = await tx.students.create({
    data: {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      admission_number: item.learner_number,
      first_name: item.first_name,
      last_name: item.last_name,
      date_of_birth: item.date_of_birth ?? null,
      gender: item.gender ?? null,
      current_status: 'active',
    },
    select: { id: true },
  });
  return {
    outcome: LEARNER_BATCH_OUTCOMES.COMMITTED,
    error_code: null,
    capacity_snapshot: null,
    effect_id: randomUUID(),
    student_id: learner.id,
    enrollment_id: null,
  };
}
