import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { LMS_JOURNEY_CAPABILITY } from '../../common/capabilities/lms-assignment-journey.capabilities';
import {
  assertJourneyStaffAuthority,
  isUniqueViolation,
  journeyNotFound,
} from '../lms-assignment-journey.helper';
import { resolveScopedAttempt } from './lms-assignment-result.helper';
import { resolveEffectiveAssessmentPolicy } from './lms-assignment-lateness.policy';
import { journeyAuditInTx } from './lms-assignment-journey-audit.helper';
import { LmsAssignmentJourneyLatenessReviewDto } from '../dto/lms-assignment-journey.dto';

/**
 * US-64.4 / FR-012 / FR-014: typed lateness review over a feature 65 attempt. A review appends
 * a new journey fact version; nothing here changes a mark or writes a penalty or misconduct
 * label. Extensions are feature 65's superseding policy versions
 * (POST /lms/assignments/:id/extensions); this service grants none.
 */
@Injectable()
export class LmsAssignmentLatenessReviewService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * FR-012: a typed outcome appends a new fact version and keeps the original. APPLY_POLICY
   * needs an approved effective-dated policy, which does not exist yet, so it is refused.
   */
  async review(
    tenantId: string,
    actorId: string,
    attemptId: string,
    dto: LmsAssignmentJourneyLatenessReviewDto,
  ) {
    const { scope } = await resolveScopedAttempt(
      this.prisma,
      tenantId,
      attemptId,
    );
    await assertJourneyStaffAuthority(
      this.prisma,
      scope,
      actorId,
      LMS_JOURNEY_CAPABILITY.LATENESS_REVIEW,
    );
    const where = {
      tenant_id: tenantId,
      organization_id: scope.organizationId,
      attempt_id: attemptId,
    };
    const latest = await this.prisma.assignment_lateness_facts.findFirst({
      where,
      orderBy: { fact_version: 'desc' },
    });
    if (!latest) throw journeyNotFound();
    const isReplay =
      latest.fact_version === dto.factVersion + 1 &&
      latest.review_state === 'REVIEWED' &&
      latest.review_outcome === dto.outcome &&
      latest.reason_code === dto.reasonCode &&
      latest.decided_by === actorId;
    if (isReplay) return { replayed: true, body: factBody(latest) };
    if (
      latest.fact_version !== dto.factVersion ||
      latest.review_state !== 'OPEN'
    ) {
      throw new DomainException(
        ErrorCode.LMS_ASSIGNMENT_REVIEW_NOT_OPEN,
        'This lateness fact is not open for review.',
      );
    }
    if (
      dto.outcome === 'APPLY_POLICY' &&
      !resolveEffectiveAssessmentPolicy(scope, new Date())
    ) {
      throw new DomainException(
        ErrorCode.LMS_ASSIGNMENT_POLICY_REQUIRED,
        'No approved assessment policy is in force.',
      );
    }
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.assignment_lateness_facts.create({
          data: {
            ...where,
            fact_version: latest.fact_version + 1,
            receipt_at: latest.receipt_at,
            school_local_receipt: latest.school_local_receipt,
            version_id: latest.version_id,
            extension_version: latest.extension_version,
            classification: latest.classification,
            review_state: 'REVIEWED',
            review_outcome: dto.outcome,
            reason_code: dto.reasonCode,
            decided_by: actorId,
          },
        });
        await journeyAuditInTx(tx, {
          tenantId,
          organizationId: scope.organizationId,
          actorId,
          action: 'LMS_ASSIGNMENT_REVIEW_LATENESS',
          resourceType: 'assignment_lateness_fact',
          resourceId: created.id,
          changes: { fact_version: created.fact_version, outcome: dto.outcome },
        });
        return created;
      });
      return { replayed: false, body: factBody(row) };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new DomainException(
        ErrorCode.LMS_ASSIGNMENT_REVIEW_NOT_OPEN,
        'A concurrent review won; reload.',
      );
    }
  }
}

function factBody(row: {
  fact_version: number;
  classification: string;
  review_state: string;
  review_outcome: string | null;
}) {
  return {
    factVersion: row.fact_version,
    classification: row.classification,
    reviewState: row.review_state,
    reviewOutcome: row.review_outcome,
  };
}
