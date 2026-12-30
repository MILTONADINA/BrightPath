import { Prisma } from '@prisma/client';
import type { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { batchWithdrawActiveEnrollments } from '../enrollment-batch-withdraw.helper';
import { LEARNER_BATCH_OUTCOMES } from './learner-batch.constants';
import { writeLearnerBatchAudit } from './learner-batch-audit.helper';
import type { Feature96LearnerBatchSupersedeDto } from './dto/learner-batch-actions.dto';
import type { Feature96LearnerBatchSupersessionDto } from './dto/learner-batch-response.dto';
import type {
  LearnerBatchActor,
  LearnerBatchRow,
} from './learner-batch-scope.helper';

type SupersessionRow =
  Prisma.learner_batch_item_supersessionsGetPayload<object>;

export function toSupersession(
  row: SupersessionRow,
): Feature96LearnerBatchSupersessionDto {
  return {
    supersession_id: row.id,
    item_index: row.item_index,
    sequence: row.sequence,
    kind: row.kind,
    reason_class: row.reason_class,
    prior_outcome: row.prior_outcome,
    outcome: row.outcome,
    withdrawn_enrollment_id: row.withdrawn_enrollment_id,
  };
}

function notSupersedable(message: string): DomainException {
  return new DomainException(
    ErrorCode.ENROLMENT_BATCH_ITEM_NOT_SUPERSEDABLE,
    message,
  );
}

/**
 * FR-005: append one reasoned superseding outcome to a terminal batch item.
 * The item row and every enrolment/attendance/grade/invoice row stay as they
 * are; the only domain effect permitted is LB-06-F01's "withdraw then
 * re-enrol": a `correction` to `withdrawn` withdraws the item's own committed
 * membership through the shared active-state CAS (re-enrolment is a new batch
 * item). Runs inside the caller's transaction.
 */
export async function appendLearnerBatchSupersession(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  actor: LearnerBatchActor,
  batch: LearnerBatchRow,
  itemIndex: number,
  dto: Feature96LearnerBatchSupersedeDto,
): Promise<Feature96LearnerBatchSupersessionDto> {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: batch.organization_id,
    batch_id: batch.id,
  };
  const item = await tx.learner_batch_items.findFirst({
    where: { ...scope, item_index: itemIndex },
  });
  if (!item) throw notSupersedable('Batch item not found');
  if (item.outcome === LEARNER_BATCH_OUTCOMES.PENDING) {
    throw notSupersedable('Only a decided item can be superseded');
  }
  const previous = await tx.learner_batch_item_supersessions.findFirst({
    where: { ...scope, item_index: itemIndex },
    orderBy: { sequence: 'desc' },
  });
  if (previous?.outcome === 'withdrawn') {
    throw notSupersedable('The item membership was already withdrawn');
  }
  const priorOutcome = previous?.outcome ?? item.outcome;
  let withdrawnEnrollmentId: string | null = null;
  if (dto.outcome === 'withdrawn') {
    if (
      dto.kind !== 'correction' ||
      item.outcome !== LEARNER_BATCH_OUTCOMES.COMMITTED ||
      !item.enrollment_id
    ) {
      throw notSupersedable('Only a committed item can be withdrawn');
    }
    const [result] = await batchWithdrawActiveEnrollments(
      tx,
      actor.tenantId,
      [item.enrollment_id],
      `learner_batch_correction:${dto.reason_class}`,
      audit,
      actor.actorId,
    );
    if (!result?.success) {
      throw notSupersedable('The membership is no longer active');
    }
    withdrawnEnrollmentId = item.enrollment_id;
  }
  const row = await tx.learner_batch_item_supersessions.create({
    data: {
      ...scope,
      item_index: itemIndex,
      sequence: (previous?.sequence ?? 0) + 1,
      kind: dto.kind,
      reason_class: dto.reason_class,
      prior_outcome: priorOutcome,
      outcome: dto.outcome,
      withdrawn_enrollment_id: withdrawnEnrollmentId,
      actor_id: actor.actorId,
      intent_id: dto.intent_id,
    },
  });
  await writeLearnerBatchAudit(tx, {
    tenantId: actor.tenantId,
    organizationId: batch.organization_id,
    actorId: actor.actorId,
    batchId: batch.id,
    action: 'learner_batch.item_superseded',
    details: {
      item_index: itemIndex,
      kind: dto.kind,
      reason_class: dto.reason_class,
      prior_outcome: priorOutcome,
      outcome: dto.outcome,
      sequence: row.sequence,
      enrollment_id: withdrawnEnrollmentId,
    },
  });
  return toSupersession(row);
}
