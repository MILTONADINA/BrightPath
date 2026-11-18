import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { recordAdmissionFact } from './admissions-fact.helper';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import { RecordReviewDto } from './dto/record-review.dto';

/** Application states in which a review may be recorded. */
const REVIEWABLE_STATES: readonly string[] = ['SUBMITTED', 'UNDER_REVIEW'];

export interface ReviewView {
  id: string;
  application_id: string;
  review_state: string;
  source_versions: Prisma.JsonValue;
  intent_id: string;
  created_at: Date;
}

interface StoredReview {
  id: string;
  application_id: string;
  organization_id: string;
  review_state: string;
  source_versions: Prisma.JsonValue;
  intent_id: string;
  created_at: Date;
}

/**
 * BP-APPLICATION-REVIEW-001 (FR-003). Records one conflict-checked review. The
 * review never decides admission and never issues an offer. Moving the
 * application to UNDER_REVIEW is a compare-and-set on its state, in the same
 * transaction as the review and its audit row.
 */
@Injectable()
export class AdmissionsReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
  ) {}

  async recordReview(
    tenantId: string,
    applicationId: string,
    dto: RecordReviewDto,
    reviewerId: string,
  ): Promise<ReviewView> {
    await this.scope.assert(
      tenantId,
      reviewerId,
      dto.organization_id,
      'admissions.review',
      'Application not found.',
    );
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.replayOrConflict(replay, applicationId, dto);

    const application = await this.prisma.admission_applications.findFirst({
      where: {
        id: applicationId,
        tenant_id: tenantId,
        organization_id: dto.organization_id,
      },
      select: { id: true, state: true },
    });
    if (!application) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Application not found.',
      );
    }
    if (dto.conflict_declaration) {
      throw new DomainException(
        ErrorCode.ADMISSIONS_REVIEW_CONFLICT_DECLARED,
        'The reviewer has a declared conflict and cannot review this application.',
      );
    }
    if (!REVIEWABLE_STATES.includes(application.state)) {
      throw this.stateConflict();
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.admission_reviews.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            application_id: applicationId,
            reviewer_id: reviewerId,
            review_state: dto.state,
            conflict_declared: false,
            source_versions: dto.source_versions,
            intent_id: dto.intent_id,
          },
        });
        const moved = await tx.admission_applications.updateMany({
          where: {
            id: applicationId,
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            state: { in: [...REVIEWABLE_STATES] },
          },
          data: { state: 'UNDER_REVIEW', version: { increment: 1 } },
        });
        if (moved.count !== 1) throw this.stateConflict();
        await recordAdmissionFact(
          tx,
          this.audit,
          {
            tenantId,
            userId: reviewerId,
            action: 'CREATE',
            resourceType: 'AdmissionReview',
            resourceId: row.id,
            schoolId: dto.organization_id,
            changes: { review_state: dto.state },
          },
          'ADMISSION_REVIEW_RECORDED',
        );
        return toView(row);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.replayOrConflict(winner, applicationId, dto);
      }
      throw error;
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.admission_reviews.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private replayOrConflict(
    row: StoredReview,
    applicationId: string,
    dto: RecordReviewDto,
  ): ReviewView {
    const same =
      row.application_id === applicationId &&
      row.organization_id === dto.organization_id &&
      row.review_state === dto.state;
    if (!same) {
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
        'This intent was already used for a different review.',
      );
    }
    return toView(row);
  }

  private stateConflict(): DomainException {
    return new DomainException(
      ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
      'The application is not in a state that accepts a review.',
    );
  }
}

function toView(row: StoredReview): ReviewView {
  return {
    id: row.id,
    application_id: row.application_id,
    review_state: row.review_state,
    source_versions: row.source_versions,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
