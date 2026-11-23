import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { resolveBulkEnrollDate } from '../enrollment-bulk-capacity-guard';
import { LEARNER_BATCH_STATES } from './learner-batch.constants';
import type { Feature96LearnerBatchCreateDto } from './dto/learner-batch-create.dto';
import {
  assertLearnerBatchAuthority,
  loadScopedLearnerBatch,
  type LearnerBatchActor,
} from './learner-batch-scope.helper';
import { validateLearnerBatchItems } from './learner-batch-validate.helper';
import {
  idempotencyMismatch,
  learnerBatchFingerprint,
  learnerBatchIdempotencyKey,
  persistValidatedLearnerBatch,
} from './learner-batch-create.helper';
import {
  claimLearnerBatchLease,
  finalizeLearnerBatch,
  releaseLearnerBatchLease,
} from './learner-batch-lease.helper';
import { runLearnerBatchChunk } from './learner-batch-chunk.helper';
import {
  findLearnerBatchItemPage,
  toLearnerBatchSummary,
} from './learner-batch-read.helper';
import { cancelLearnerBatch } from './learner-batch-cancel.helper';
import { readLearnerBatchOptions } from './learner-batch-options-helper';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';

/**
 * Feature 96 (BP-BLUEPRINT-0472-001) learner roster batch:
 * validate (no effect) → commit (per item, restartable) → read / cancel.
 */
@Injectable()
export class LearnerBatchService {
  private readonly logger = new Logger(LearnerBatchService.name);

  constructor(private readonly prisma: PrismaService) {}

  options(
    actor: LearnerBatchActor,
    scope: ActorOrganizationScope,
    query: Parameters<typeof readLearnerBatchOptions>[3],
  ) {
    return readLearnerBatchOptions(this.prisma, actor, scope, query);
  }

  /** FR-004 validation pass; idempotent by intent id / Idempotency-Key. */
  async create(
    actor: LearnerBatchActor,
    dto: Feature96LearnerBatchCreateDto,
    headerKey?: string,
  ) {
    await assertLearnerBatchAuthority(this.prisma, actor, dto.organization_id);
    const idempotencyKey = learnerBatchIdempotencyKey(dto.intent_id, headerKey);
    const fingerprint = learnerBatchFingerprint(dto);
    const replay = await this.findReplay(actor, dto, idempotencyKey);
    if (replay) {
      if (replay.request_fingerprint !== fingerprint) {
        throw idempotencyMismatch();
      }
      return toLearnerBatchSummary(replay);
    }
    const findings = await validateLearnerBatchItems(
      this.prisma,
      {
        tenantId: actor.tenantId,
        organizationId: dto.organization_id,
        academicYearId: dto.academic_year_id,
      },
      dto.items,
    );
    try {
      const batch = await this.prisma.$transaction((tx) =>
        persistValidatedLearnerBatch(tx, actor, dto, findings, {
          idempotencyKey,
          fingerprint,
        }),
      );
      return toLearnerBatchSummary(batch);
    } catch (error) {
      // A concurrent duplicate submission lost the unique (intent / key) race:
      // answer with the winner's stored state, or a mismatch if it differs.
      if (!isUniqueViolation(error)) throw error;
      const winner = await this.findReplay(actor, dto, idempotencyKey);
      if (!winner || winner.request_fingerprint !== fingerprint) {
        throw idempotencyMismatch();
      }
      return toLearnerBatchSummary(winner);
    }
  }

  /**
   * Start or resume commit: claims the lease, applies at most one chunk of
   * pending items (each in its own Serializable transaction), then finalizes
   * when nothing is pending. A repeated call after completion returns the
   * stored state and effect ids; committed items are never re-applied.
   */
  async commit(actor: LearnerBatchActor, batchId: string, intentId: string) {
    const batch = await loadScopedLearnerBatch(this.prisma, actor, batchId);
    if (batch.intent_id !== intentId) throw idempotencyMismatch();
    if (
      batch.state === LEARNER_BATCH_STATES.COMMITTED ||
      batch.state === LEARNER_BATCH_STATES.COMPLETED_WITH_FAILURES
    ) {
      return toLearnerBatchSummary(batch);
    }
    if (batch.state === LEARNER_BATCH_STATES.CANCELLED) {
      throw new DomainException(
        ErrorCode.ENROLMENT_BATCH_NOT_COMMITTABLE,
        'The batch was cancelled; committed items remain',
      );
    }
    const key = {
      tenantId: actor.tenantId,
      organizationId: batch.organization_id,
      batchId: batch.id,
    };
    const owner = await claimLearnerBatchLease(this.prisma, key);
    try {
      // "Revoked access mid-flow": authority is re-checked before the chunk.
      await assertLearnerBatchAuthority(
        this.prisma,
        actor,
        batch.organization_id,
      );
      await runLearnerBatchChunk(this.prisma, {
        ...key,
        academicYearId: batch.academic_year_id,
        leaseOwner: owner,
        actorId: actor.actorId,
        enrollmentDate: await resolveBulkEnrollDate(
          this.prisma,
          actor.tenantId,
        ),
      });
      await finalizeLearnerBatch(this.prisma, key, owner, actor.actorId);
    } finally {
      await releaseLearnerBatchLease(this.prisma, key, owner).catch((error) =>
        this.logger.warn(
          `learner batch lease release failed batch_id=${batch.id}: ${
            error instanceof Error ? error.name : 'unknown'
          }`,
        ),
      );
    }
    return this.get(actor, batch.id);
  }

  async get(actor: LearnerBatchActor, batchId: string) {
    const batch = await loadScopedLearnerBatch(this.prisma, actor, batchId);
    return toLearnerBatchSummary(batch);
  }

  async items(
    actor: LearnerBatchActor,
    batchId: string,
    query: { limit?: number; after?: number },
  ) {
    const batch = await loadScopedLearnerBatch(this.prisma, actor, batchId);
    return findLearnerBatchItemPage(this.prisma, batch, query);
  }

  /** Stops further items; committed items remain. Idempotent. */
  async cancel(actor: LearnerBatchActor, batchId: string, intentId: string) {
    const batch = await loadScopedLearnerBatch(this.prisma, actor, batchId);
    if (batch.intent_id !== intentId) throw idempotencyMismatch();
    await cancelLearnerBatch(this.prisma, actor, batch);
    return this.get(actor, batch.id);
  }

  private findReplay(
    actor: LearnerBatchActor,
    dto: Pick<Feature96LearnerBatchCreateDto, 'intent_id' | 'organization_id'>,
    idempotencyKey: string,
  ) {
    return this.prisma.learner_batches.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: dto.organization_id,
        OR: [
          { intent_id: dto.intent_id },
          { created_by: actor.actorId, idempotency_key: idempotencyKey },
        ],
      },
    });
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
