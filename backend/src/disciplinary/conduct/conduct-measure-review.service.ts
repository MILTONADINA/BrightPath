import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  ConductMeasureReviewDto,
  ConductMeasureReviewResponseDto,
} from '../dto/conduct-measure-review.dto';
import { assertSafetyAuthority } from './conduct-safety-authority.helper';
import { assertConflictCleared } from './conduct-conflict-gate';
import { intakeRequestDigest } from './conduct-intake.helper';
import {
  assertIndependentReviewer,
  assertReviewAdmissible,
} from './conduct-measure-review.policy';
import {
  loadReviewStates,
  safetySchools,
  stateOf,
} from './conduct-measure-review.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

const MEASURE_NOT_FOUND = 'Protective measure not found';

type ReviewRow = {
  id: string;
  measure_id: string;
  request_digest: string;
  decision: string;
  reason_code: string;
  new_review_by: Date | null;
  new_expires_at: Date | null;
  reviewer_id: string;
  reviewed_at: Date;
};

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

function toView(
  row: ReviewRow,
  replayed: boolean,
): ConductMeasureReviewResponseDto {
  return {
    id: row.id,
    measure_id: row.measure_id,
    decision: row.decision,
    reason_code: row.reason_code,
    new_review_by: row.new_review_by?.toISOString() ?? null,
    new_expires_at: row.new_expires_at?.toISOString() ?? null,
    reviewer_id: row.reviewer_id,
    reviewed_at: row.reviewed_at.toISOString(),
    replayed,
  };
}

/**
 * FR-002 / US-60.2: independent review (continue, extend or end) of an
 * emergency protective measure. The measure is resolved inside the caller's
 * tenant and the school leaves where the caller holds safety authority (404
 * otherwise). The reviewer must hold current safety authority, a clear latest
 * 'protective_reviewer' conflict check for the case, and must be neither the
 * measure author nor its safety authority (403). Every check runs before any
 * write; the review row and its audit row are written in one transaction. A
 * replay of the same intent returns the same review.
 */
@Injectable()
export class ConductMeasureReviewService {
  constructor(private readonly prisma: PrismaService) {}

  async review(
    tenantId: string,
    actorId: string,
    measureId: string,
    dto: ConductMeasureReviewDto,
    now: Date = new Date(),
  ): Promise<ConductMeasureReviewResponseDto> {
    const schools = await safetySchools(this.prisma, tenantId, actorId);
    const measure = await this.prisma.conduct_protective_measures.findFirst({
      where: {
        id: measureId,
        tenant_id: tenantId,
        organization_id: { in: schools },
      },
    });
    if (!measure) throw new NotFoundException(MEASURE_NOT_FOUND);
    const org = measure.organization_id;
    await assertSafetyAuthority(this.prisma, tenantId, actorId, org);

    const digest = intakeRequestDigest({
      ...dto,
      measure_id: measureId,
      actor_id: actorId,
    });
    const replay = await this.findReplay(tenantId, dto.intent_id, digest);
    if (replay) return toView(replay, true);

    assertIndependentReviewer(actorId, measure);
    await assertConflictCleared(
      this.prisma,
      tenantId,
      measure.behavior_incident_id,
      actorId,
      'protective_reviewer',
    );
    const states = await loadReviewStates(
      this.prisma,
      tenantId,
      [org],
      [measure.id],
    );
    assertReviewAdmissible(stateOf(measure, states), dto, now);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.conduct_measure_reviews.create({
          data: {
            tenant_id: tenantId,
            organization_id: org,
            measure_id: measure.id,
            intent_id: dto.intent_id,
            request_digest: digest,
            decision: dto.decision,
            reason_code: dto.reason_code,
            new_review_by:
              dto.decision === 'extend' && dto.new_review_by
                ? new Date(dto.new_review_by)
                : null,
            new_expires_at:
              dto.decision === 'extend' && dto.new_expires_at
                ? new Date(dto.new_expires_at)
                : null,
            reviewer_id: actorId,
            reviewed_at: now,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: `conduct.protective_measure.review.${dto.decision}`,
            resource_type: 'conduct_measure_review',
            resource_id: row.id,
            school_id: org,
            status: 'success',
          },
        });
        return row;
      });
      return toView(created, false);
    } catch (error) {
      // A concurrent replay with the same intent wins the unique key.
      if (isUniqueViolation(error)) {
        const winner = await this.findReplay(tenantId, dto.intent_id, digest);
        if (winner) return toView(winner, true);
      }
      // A concurrent 'end' makes the database guard refuse: answer 409, not 500.
      const after = await loadReviewStates(
        this.prisma,
        tenantId,
        [org],
        [measure.id],
      );
      assertReviewAdmissible(stateOf(measure, after), dto, now);
      throw error;
    }
  }

  private async findReplay(
    tenantId: string,
    intentId: string,
    digest: string,
  ): Promise<ReviewRow | null> {
    const row = await this.prisma.conduct_measure_reviews.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    if (!row) return null;
    if (row.request_digest !== digest) {
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
        'intent_id was already used for another review',
      );
    }
    return row;
  }
}
