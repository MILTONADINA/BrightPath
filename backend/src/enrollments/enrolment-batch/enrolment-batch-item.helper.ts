import {
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { authorizeExistingRecord } from './enrolment-batch-existing-record.helper';
import {
  createEnrolmentInTransaction,
  lockMembershipYear,
  mapConcurrentWriteError,
} from '../../enrolment-create/enrolment-create-transaction.helper';
import { loadPublishedPolicy } from '../../enrolment-create/enrolment-create-helper';
import { ENROLMENT_PREREQUISITE_POLICY_VERSION } from '../../enrolment-create/enrolment-prerequisite-policy.helper';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import { learnerBatchGrantScope } from '../learner-batch/learner-batch-scope.helper';
import {
  LearnerBatchLeaseLostError,
  type LearnerBatchItemContext,
} from '../learner-batch/learner-batch-item-commit.helper';
import { recordLearnerBatchItemOutcome } from '../learner-batch/learner-batch-item-record.helper';
import { enrolmentCapacitySnapshot } from './enrolment-batch-capacity.helper';

class EnrolmentBatchItemRefusal extends ConflictException {
  constructor(
    code: string,
    policyVersion: string,
    readonly capacitySnapshot: Prisma.InputJsonValue | null,
  ) {
    super({ code, policy_version: policyVersion });
  }
}

export const ENROLMENT_BATCH_POLICY_VERSION = `enrolment-prerequisite:v${ENROLMENT_PREREQUISITE_POLICY_VERSION}`;
export interface EnrolmentBatchContext extends LearnerBatchItemContext {
  cohortVersionId: string;
  effectiveFrom: string;
}

/** Each invocation owns one Serializable transaction; all failures escape to rollback. */
export async function commitEnrolmentBatchItem(
  tx: Prisma.TransactionClient,
  ctx: EnrolmentBatchContext,
  index: number,
): Promise<string | null> {
  const batch = await tx.learner_batches.findFirst({
    where: {
      id: ctx.batchId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      operation: 'enrolment',
      state: 'processing',
      lease_owner: ctx.leaseOwner,
    },
  });
  if (!batch) throw new LearnerBatchLeaseLostError('Batch lease lost');
  const item = await tx.learner_batch_items.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      batch_id: ctx.batchId,
      item_index: index,
      outcome: 'pending',
    },
  });
  if (!item) return null;

  const policy = await loadPublishedPolicy(
    tx,
    ctx.tenantId,
    ctx.organizationId,
  );
  const policyVersion = `${ENROLMENT_BATCH_POLICY_VERSION}:${policy?.id ?? 'unconfigured'}`;
  let snapshot: Prisma.InputJsonValue | null = null;
  try {
    const scope = await learnerBatchGrantScope(
      tx,
      { tenantId: ctx.tenantId, actorId: ctx.actorId },
      'BP-ENROLMENT-BATCH-001',
    );
    assertScopeCoversOrganization(
      scope,
      ctx.organizationId,
      'the enrolment school',
    );
    if (!item.student_id)
      throw new NotFoundException({
        code: 'ENROLMENT_BATCH_LEARNER_NOT_FOUND',
      });
    const learner = await tx.students.findFirst({
      where: {
        id: item.student_id,
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        admission_number: item.learner_number,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!learner)
      throw new NotFoundException({
        code: 'ENROLMENT_BATCH_LEARNER_NOT_FOUND',
      });
    // FR-023: the learner-year lock comes before the cohort capacity lock.
    await lockCohortYearOfLearner(tx, ctx, item.student_id);
    const observed = await enrolmentCapacitySnapshot(tx, ctx);
    snapshot = observed
      ? { capacity: observed.capacity, active: observed.active }
      : null;
    const prerequisiteRecordId =
      item.prerequisite_record_id ??
      (await authorizeExistingRecord(tx, ctx.actorId, policy, {
        tenantId: ctx.tenantId,
        organizationId: ctx.organizationId,
        cohortVersionId: ctx.cohortVersionId,
        learnerId: item.student_id,
      }));
    const membership = await createEnrolmentInTransaction(
      tx,
      ctx.tenantId,
      ctx.actorId,
      {
        organization_id: ctx.organizationId,
        learner_id: item.student_id,
        cohort_version_id: ctx.cohortVersionId,
        effective_from: ctx.effectiveFrom,
        prerequisite_record_id: prerequisiteRecordId,
        intent_id: item.item_id,
      },
    );
    if (!item.prerequisite_record_id) {
      // The item keeps the record it consumed, so the committed check still
      // requires its membership id.
      await tx.learner_batch_items.updateMany({
        where: {
          tenant_id: ctx.tenantId,
          organization_id: ctx.organizationId,
          batch_id: ctx.batchId,
          item_index: index,
          outcome: 'pending',
        },
        data: { prerequisite_record_id: prerequisiteRecordId },
      });
    }
    await recordLearnerBatchItemOutcome(tx, { ...ctx, policyVersion }, item, {
      outcome: 'committed',
      error_code: null,
      capacity_snapshot: snapshot,
      effect_id: membership.id,
      student_id: item.student_id,
      enrollment_id: membership.id,
    });
    return 'committed';
  } catch (caught) {
    const error = mapConcurrentWriteError(caught);
    if (!(error instanceof HttpException)) throw error;
    const response = error.getResponse();
    const code =
      typeof response === 'object' &&
      'code' in response &&
      typeof response.code === 'string'
        ? response.code
        : 'ENROLMENT_BATCH_ITEM_REFUSED';
    throw new EnrolmentBatchItemRefusal(code, policyVersion, snapshot);
  }
}

/** An unreadable cohort takes no lock; the membership create then refuses it. */
async function lockCohortYearOfLearner(
  tx: Prisma.TransactionClient,
  ctx: EnrolmentBatchContext,
  learnerId: string,
): Promise<void> {
  const cohort = await tx.academic_cohort_versions.findFirst({
    where: {
      id: ctx.cohortVersionId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    },
    select: { calendar_version_id: true },
  });
  if (!cohort) return;
  await lockMembershipYear(tx, {
    tenantId: ctx.tenantId,
    organizationId: ctx.organizationId,
    learnerId,
    calendarVersionId: cohort.calendar_version_id,
  });
}

export function enrolmentBatchFailure(error: unknown) {
  if (error instanceof HttpException) {
    const response = error.getResponse();
    if (
      typeof response === 'object' &&
      'code' in response &&
      typeof response.code === 'string'
    ) {
      return {
        outcome: 'conflicted',
        code: response.code,
        capacitySnapshot:
          error instanceof EnrolmentBatchItemRefusal
            ? error.capacitySnapshot
            : undefined,
        policyVersion:
          'policy_version' in response &&
          typeof response.policy_version === 'string'
            ? response.policy_version
            : ENROLMENT_BATCH_POLICY_VERSION,
      };
    }
    return {
      outcome: 'conflicted',
      code:
        error instanceof NotFoundException
          ? 'ENROLMENT_BATCH_LEARNER_NOT_FOUND'
          : 'ENROLMENT_BATCH_ITEM_REFUSED',
      policyVersion: ENROLMENT_BATCH_POLICY_VERSION,
    };
  }
  return {
    outcome: 'indeterminate',
    code: 'ENROLMENT.BATCH.OUTCOME_UNKNOWN',
    policyVersion: ENROLMENT_BATCH_POLICY_VERSION,
  };
}
