import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { idempotencyFingerprint } from '../../common/idempotency-fingerprint.helper';
import {
  LEARNER_BATCH_CONTRACT_VERSION,
  LEARNER_BATCH_OUTCOMES,
  LEARNER_BATCH_STATES,
} from './learner-batch.constants';
import type { Feature96LearnerBatchCreateDto } from './dto/learner-batch-create.dto';
import type { LearnerBatchItemFinding } from './learner-batch-validate.helper';
import { learnerNumberKey } from './learner-batch-validate.helper';
import { writeLearnerBatchAudit } from './learner-batch-audit.helper';
import type { LearnerBatchActor } from './learner-batch-scope.helper';

const FINGERPRINT_NAMESPACE = 'feature96:learner-batch:create:v1';
const KEY_NAMESPACE = 'feature96:learner-batch:key:v1';

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** Request digest over every effect-defining field (order of items matters). */
export function learnerBatchFingerprint(
  dto: Feature96LearnerBatchCreateDto,
): string {
  return idempotencyFingerprint(FINGERPRINT_NAMESPACE, {
    organization_id: dto.organization_id,
    academic_year_id: dto.academic_year_id,
    items: dto.items.map((i) => ({
      learner_number: learnerNumberKey(i.learner_number),
      first_name: i.first_name,
      last_name: i.last_name,
      grade_level_id: i.grade_level_id,
      class_section_id: i.class_section_id,
      status: i.status,
      date_of_birth: i.date_of_birth ?? null,
      gender: i.gender ?? null,
    })),
  });
}

/** char(64) idempotency key: the Idempotency-Key header, else the intent id. */
export function learnerBatchIdempotencyKey(
  intentId: string,
  headerKey?: string,
): string {
  return idempotencyFingerprint(KEY_NAMESPACE, headerKey || intentId);
}

export function idempotencyMismatch(): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message:
      'This idempotency key is already bound to different request content.',
  });
}

function countOutcome(findings: LearnerBatchItemFinding[], outcome: string) {
  return findings.filter((f) => f.outcome === outcome).length;
}

/**
 * Persist the validated batch and one row per item in one transaction. No
 * student or enrolment is written here (validation pass has no effect).
 */
export async function persistValidatedLearnerBatch(
  tx: Prisma.TransactionClient,
  actor: LearnerBatchActor,
  dto: Feature96LearnerBatchCreateDto,
  findings: LearnerBatchItemFinding[],
  keys: { idempotencyKey: string; fingerprint: string },
) {
  const O = LEARNER_BATCH_OUTCOMES;
  const firstPending = findings.find((f) => f.outcome === O.PENDING);
  const batch = await tx.learner_batches.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      academic_year_id: dto.academic_year_id,
      created_by: actor.actorId,
      intent_id: dto.intent_id,
      idempotency_key: keys.idempotencyKey,
      request_fingerprint: keys.fingerprint,
      state: LEARNER_BATCH_STATES.VALIDATED,
      total_items: dto.items.length,
      next_item_index: firstPending?.item_index ?? dto.items.length,
      pending_count: countOutcome(findings, O.PENDING),
      rejected_count: countOutcome(findings, O.REJECTED),
      conflicted_count: countOutcome(findings, O.CONFLICTED),
      skipped_duplicate_count: countOutcome(findings, O.SKIPPED_DUPLICATE),
      contract_version: LEARNER_BATCH_CONTRACT_VERSION,
    },
  });
  await tx.learner_batch_items.createMany({
    data: dto.items.map((item, index) => {
      const f = findings[index];
      return {
        tenant_id: actor.tenantId,
        organization_id: dto.organization_id,
        batch_id: batch.id,
        item_index: index,
        learner_number: learnerNumberKey(item.learner_number),
        first_name: item.first_name,
        last_name: item.last_name,
        grade_level_id: item.grade_level_id,
        class_section_id: item.class_section_id,
        requested_status: item.status,
        date_of_birth: item.date_of_birth ? new Date(item.date_of_birth) : null,
        gender: item.gender ?? null,
        duplicate_of_index: f.duplicate_of_index,
        validation_code: f.validation_code,
        outcome: f.outcome,
        error_code: f.error_code,
        decided_at: f.outcome === O.PENDING ? null : new Date(),
      };
    }),
  });
  await writeLearnerBatchAudit(tx, {
    tenantId: actor.tenantId,
    organizationId: dto.organization_id,
    actorId: actor.actorId,
    batchId: batch.id,
    action: 'learner_batch.validated',
    details: {
      total_items: dto.items.length,
      rejected: batch.rejected_count,
      conflicted: batch.conflicted_count,
      skipped_duplicate: batch.skipped_duplicate_count,
    },
  });
  return batch;
}
