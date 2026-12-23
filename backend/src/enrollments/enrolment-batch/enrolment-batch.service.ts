import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { idempotencyFingerprint } from '../../common/idempotency-fingerprint.helper';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import { assertLearnerBatchBound } from '../learner-batch/learner-only-batch-guard-helper';
import {
  learnerBatchGrantScope,
  loadScopedLearnerBatch,
  type LearnerBatchActor,
} from '../learner-batch/learner-batch-scope.helper';
import {
  idempotencyMismatch,
  isUniqueViolation,
} from '../learner-batch/learner-batch-create.helper';
import {
  claimLearnerBatchLease,
  finalizeLearnerBatch,
  releaseLearnerBatchLease,
} from '../learner-batch/learner-batch-lease.helper';
import { runLearnerBatchChunk } from '../learner-batch/learner-batch-chunk.helper';
import { findLearnerBatchItemPage } from '../learner-batch/learner-batch-read.helper';
import { cancelLearnerBatch } from '../learner-batch/learner-batch-cancel.helper';
import { EnrolmentBatchCreateDto } from './enrolment-batch.dto';
import { enrolmentBatchSummary } from './enrolment-batch-response.dto';
import {
  persistEnrolmentBatch,
  validateEnrolmentBatch,
} from './enrolment-batch-create.helper';
import {
  commitEnrolmentBatchItem,
  enrolmentBatchFailure,
  ENROLMENT_BATCH_POLICY_VERSION,
  type EnrolmentBatchContext,
} from './enrolment-batch-item.helper';
import { assertEnrolmentAuthority } from './enrolment-batch-existing-record.helper';

@Injectable()
export class EnrolmentBatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(actor: LearnerBatchActor, dto: EnrolmentBatchCreateDto) {
    assertLearnerBatchBound(dto.items.length);
    const scope = await learnerBatchGrantScope(
      this.prisma,
      actor,
      'BP-ENROLMENT-BATCH-001',
    );
    assertScopeCoversOrganization(
      scope,
      dto.organization_id,
      'the enrolment school',
    );
    if (dto.items.some((item) => !item.prerequisite_record_id)) {
      await assertEnrolmentAuthority(
        this.prisma,
        actor.tenantId,
        actor.actorId,
        dto.organization_id,
      );
    }
    const fingerprint = idempotencyFingerprint('enrolment-batch:v1', {
      organization_id: dto.organization_id,
      cohort_version_id: dto.cohort_version_id,
      effective_from: dto.effective_from,
      items: dto.items,
    });
    const key = idempotencyFingerprint('enrolment-batch:key:v1', dto.intent_id);
    const findReplay = () =>
      this.prisma.learner_batches.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: dto.organization_id,
          operation: 'enrolment',
          intent_id: dto.intent_id,
        },
      });
    const replay = await findReplay();
    if (replay) {
      if (replay.request_fingerprint !== fingerprint)
        throw idempotencyMismatch();
      return enrolmentBatchSummary(replay);
    }
    const findings = await validateEnrolmentBatch(
      this.prisma,
      actor.tenantId,
      dto,
    );
    try {
      const batch = await this.prisma.$transaction((tx) =>
        persistEnrolmentBatch(tx, actor, dto, findings, fingerprint, key),
      );
      return enrolmentBatchSummary(batch);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await findReplay();
      if (!winner || winner.request_fingerprint !== fingerprint)
        throw idempotencyMismatch();
      return enrolmentBatchSummary(winner);
    }
  }

  async commit(actor: LearnerBatchActor, batchId: string, intentId: string) {
    const batch = await loadScopedLearnerBatch(
      this.prisma,
      actor,
      batchId,
      'enrolment',
    );
    if (batch.intent_id !== intentId) throw idempotencyMismatch();
    if (['committed', 'completed_with_failures'].includes(batch.state))
      return enrolmentBatchSummary(batch);
    if (batch.state === 'cancelled')
      throw new ConflictException('Batch cancelled');
    if (
      batch.contract_version !== 3 ||
      !batch.cohort_version_id ||
      !batch.effective_from
    )
      throw new ConflictException('Invalid enrolment batch contract');
    const key = {
      tenantId: actor.tenantId,
      organizationId: batch.organization_id,
      batchId,
    };
    const owner = await claimLearnerBatchLease(this.prisma, key);
    try {
      const ctx: EnrolmentBatchContext = {
        ...key,
        actorId: actor.actorId,
        leaseOwner: owner,
        academicYearId: '',
        enrollmentDate: batch.effective_from,
        cohortVersionId: batch.cohort_version_id,
        effectiveFrom: batch.effective_from.toISOString().slice(0, 10),
        policyVersion: ENROLMENT_BATCH_POLICY_VERSION,
        audit: this.audit,
      };
      await runLearnerBatchChunk(this.prisma, ctx, {
        commitItem: (tx, index) => commitEnrolmentBatchItem(tx, ctx, index),
        failure: enrolmentBatchFailure,
      });
      await finalizeLearnerBatch(this.prisma, key, owner, actor.actorId);
    } finally {
      await releaseLearnerBatchLease(this.prisma, key, owner);
    }
    return this.get(actor, batchId);
  }

  async get(actor: LearnerBatchActor, batchId: string) {
    return enrolmentBatchSummary(
      await loadScopedLearnerBatch(this.prisma, actor, batchId, 'enrolment'),
    );
  }

  async items(
    actor: LearnerBatchActor,
    batchId: string,
    query: { limit?: number; after?: number },
  ) {
    const batch = await loadScopedLearnerBatch(
      this.prisma,
      actor,
      batchId,
      'enrolment',
    );
    return findLearnerBatchItemPage(this.prisma, batch, query);
  }

  async cancel(actor: LearnerBatchActor, batchId: string, intentId: string) {
    const batch = await loadScopedLearnerBatch(
      this.prisma,
      actor,
      batchId,
      'enrolment',
    );
    if (batch.intent_id !== intentId) throw idempotencyMismatch();
    await cancelLearnerBatch(this.prisma, actor, batch);
    return this.get(actor, batchId);
  }
}
