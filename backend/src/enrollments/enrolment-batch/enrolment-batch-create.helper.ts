import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  assertLearnerAtSchool,
  assertPrerequisiteAuthorized,
  loadCurrentCohort,
  loadPublishedPolicy,
  prerequisiteNotConfigured,
} from '../../enrolment-create/enrolment-create-helper';
import { assertLearnerStatusPermitsMembership } from '../../enrolment-create/enrolment-prerequisite-policy.helper';
import type { LearnerBatchActor } from '../learner-batch/learner-batch-scope.helper';
import { writeLearnerBatchAudit } from '../learner-batch/learner-batch-audit.helper';
import {
  enrolmentBatchFailure,
  ENROLMENT_BATCH_POLICY_VERSION,
} from './enrolment-batch-item.helper';
import { EnrolmentBatchCreateDto } from './enrolment-batch.dto';
import { assertExistingRecordBasis } from './enrolment-batch-existing-record.helper';

type Finding = {
  outcome: string;
  code: string | null;
  duplicate: number | null;
  policyVersion: string;
};

/** Reads only. Per-item findings are advisory and are re-evaluated on commit. */
export async function validateEnrolmentBatch(
  tx: Prisma.TransactionClient,
  tenantId: string,
  dto: EnrolmentBatchCreateDto,
): Promise<Finding[]> {
  if (new Set(dto.items.map((i) => i.item_id)).size !== dto.items.length)
    throw new BadRequestException('Repeated item_id');
  const seenNumbers = new Map<string, number>();
  const seenLearners = new Map<string, number>();
  const findings: Finding[] = [];
  const policy = await loadPublishedPolicy(tx, tenantId, dto.organization_id);
  const policyVersion = `${ENROLMENT_BATCH_POLICY_VERSION}:${policy?.id ?? 'unconfigured'}`;
  for (const [index, item] of dto.items.entries()) {
    const duplicate =
      seenNumbers.get(item.learner_number) ?? seenLearners.get(item.learner_id);
    if (duplicate !== undefined) {
      findings.push({
        outcome: 'skipped_duplicate',
        code: 'ENROLMENT.BATCH.DUPLICATE_LEARNER_NUMBER',
        duplicate,
        policyVersion,
      });
      continue;
    }
    seenNumbers.set(item.learner_number, index);
    seenLearners.set(item.learner_id, index);
    try {
      if (!policy) throw prerequisiteNotConfigured();
      await assertLearnerAtSchool(
        tx,
        tenantId,
        dto.organization_id,
        item.learner_id,
      );
      const learner = await tx.students.findFirst({
        where: {
          id: item.learner_id,
          tenant_id: tenantId,
          organization_id: dto.organization_id,
          admission_number: item.learner_number,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (!learner)
        throw new BadRequestException({
          code: 'ENROLMENT_BATCH_LEARNER_NOT_FOUND',
        });
      await assertLearnerStatusPermitsMembership(
        tx,
        tenantId,
        dto.organization_id,
        item.learner_id,
      );
      await loadCurrentCohort(
        tx,
        tenantId,
        dto.organization_id,
        dto.cohort_version_id,
      );
      if (item.prerequisite_record_id) {
        await assertPrerequisiteAuthorized(
          tx,
          tenantId,
          dto.organization_id,
          item.learner_id,
          item.prerequisite_record_id,
          policy.prerequisiteKinds,
        );
      } else {
        await assertExistingRecordBasis(tx, policy, {
          tenantId,
          organizationId: dto.organization_id,
          cohortVersionId: dto.cohort_version_id,
          learnerId: item.learner_id,
        });
      }
      findings.push({
        outcome: 'pending',
        code: null,
        duplicate: null,
        policyVersion,
      });
    } catch (error) {
      const failure = enrolmentBatchFailure(error);
      findings.push({
        outcome: failure.outcome,
        code: failure.code,
        duplicate: null,
        policyVersion,
      });
    }
  }
  return findings;
}

export async function persistEnrolmentBatch(
  tx: Prisma.TransactionClient,
  actor: LearnerBatchActor,
  dto: EnrolmentBatchCreateDto,
  findings: Finding[],
  fingerprint: string,
  key: string,
) {
  const count = (outcome: string) =>
    findings.filter((f) => f.outcome === outcome).length;
  const batch = await tx.learner_batches.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      operation: 'enrolment',
      cohort_version_id: dto.cohort_version_id,
      effective_from: new Date(`${dto.effective_from}T00:00:00.000Z`),
      created_by: actor.actorId,
      intent_id: dto.intent_id,
      idempotency_key: key,
      request_fingerprint: fingerprint,
      contract_version: 3,
      total_items: dto.items.length,
      state: 'validated',
      pending_count: count('pending'),
      conflicted_count: count('conflicted'),
      rejected_count: count('rejected'),
      indeterminate_count: count('indeterminate'),
      skipped_duplicate_count: count('skipped_duplicate'),
      next_item_index:
        findings.findIndex((f) => f.outcome === 'pending') < 0
          ? dto.items.length
          : findings.findIndex((f) => f.outcome === 'pending'),
    },
  });
  await tx.learner_batch_items.createMany({
    data: dto.items.map((item, index) => ({
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      batch_id: batch.id,
      item_index: index,
      item_id: item.item_id,
      learner_number: item.learner_number,
      first_name: '',
      last_name: '',
      requested_status: 'enrolled',
      student_id: item.learner_id,
      prerequisite_record_id: item.prerequisite_record_id ?? null,
      outcome: findings[index].outcome,
      error_code: findings[index].code,
      validation_code: findings[index].code,
      duplicate_of_index: findings[index].duplicate,
      policy_version: findings[index].policyVersion,
      decided_at: findings[index].outcome === 'pending' ? null : new Date(),
    })),
  });
  await writeLearnerBatchAudit(tx, {
    tenantId: actor.tenantId,
    organizationId: dto.organization_id,
    actorId: actor.actorId,
    batchId: batch.id,
    action: 'learner_batch.validated',
    details: { total_items: dto.items.length },
  });
  return batch;
}
