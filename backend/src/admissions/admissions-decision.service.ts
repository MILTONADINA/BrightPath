import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { recordAdmissionFact } from './admissions-fact.helper';
import {
  admissionsNotFound,
  AdmissionsSchoolScope,
} from './admissions-school-scope.helper';
import { isUniqueViolation } from './admissions-write-error.helper';
import { RecordDecisionDto } from './dto/record-decision.dto';

export interface DecisionView {
  id: string;
  application_id: string;
  outcome: string;
  reasons: Prisma.JsonValue;
  decision_version: number;
  notice_state: string;
  intent_id: string;
  created_at: Date;
}

interface StoredDecision extends DecisionView {
  organization_id: string;
}

/**
 * BP-ADMISSION-DECIDE-001 (FR-004). Records one human decision and its reasons.
 * The decision is immutable (database trigger) and the application moves
 * UNDER_REVIEW -> DECIDED by compare-and-set on its version, in one
 * transaction with the audit row. No enrolment, offer or notice is created.
 */
@Injectable()
export class AdmissionsDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
  ) {}

  async recordDecision(
    tenantId: string,
    applicationId: string,
    dto: RecordDecisionDto,
    deciderId: string,
  ): Promise<DecisionView> {
    await this.scope.assert(
      tenantId,
      deciderId,
      dto.organization_id,
      'admissions.decide',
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
      select: { id: true, state: true, version: true },
    });
    if (!application) throw admissionsNotFound('Application not found.');
    if (application.state === 'DECIDED') throw this.duplicate();
    if (application.state !== 'UNDER_REVIEW') {
      throw new DomainException(
        ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
        'The application is not under review and cannot be decided.',
      );
    }
    if (dto.base_versions.application_version !== application.version) {
      throw new DomainException(
        ErrorCode.ADMISSIONS_DECISION_STALE_EVIDENCE,
        'The application changed after it was reviewed; reopen the current packet.',
      );
    }
    const review = await this.prisma.admission_reviews.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        application_id: applicationId,
        review_state: 'READY_FOR_DECISION',
      },
      select: { id: true },
    });
    if (!review) {
      throw new DomainException(
        ErrorCode.ADMISSIONS_DECISION_REVIEW_REQUIRED,
        'A current review marked ready for decision is required first.',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.admission_decisions.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            application_id: applicationId,
            decided_by: deciderId,
            outcome: dto.outcome,
            reasons: dto.reasons,
            base_versions: {
              application_version: dto.base_versions.application_version,
            },
            intent_id: dto.intent_id,
          },
        });
        const moved = await tx.admission_applications.updateMany({
          where: {
            id: applicationId,
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            state: 'UNDER_REVIEW',
            version: application.version,
          },
          data: { state: 'DECIDED', version: { increment: 1 } },
        });
        if (moved.count !== 1) {
          throw new DomainException(
            ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
            'The application changed while it was being decided.',
          );
        }
        await recordAdmissionFact(
          tx,
          this.audit,
          {
            tenantId,
            userId: deciderId,
            action: 'CREATE',
            resourceType: 'AdmissionDecision',
            resourceId: row.id,
            schoolId: dto.organization_id,
            changes: { outcome: dto.outcome },
          },
          'ADMISSION_DECISION_RECORDED',
        );
        return toView(row);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.replayOrConflict(winner, applicationId, dto);
        throw this.duplicate();
      }
      throw error;
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.admission_decisions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private replayOrConflict(
    row: StoredDecision,
    applicationId: string,
    dto: RecordDecisionDto,
  ): DecisionView {
    const same =
      row.application_id === applicationId &&
      row.organization_id === dto.organization_id &&
      row.outcome === dto.outcome;
    if (!same) {
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
        'This intent was already used for a different decision.',
      );
    }
    return toView(row);
  }

  private duplicate(): DomainException {
    return new DomainException(
      ErrorCode.ADMISSIONS_DECISION_DUPLICATE,
      'This application already has a decision.',
    );
  }
}

function toView(row: StoredDecision): DecisionView {
  return {
    id: row.id,
    application_id: row.application_id,
    outcome: row.outcome,
    reasons: row.reasons,
    decision_version: row.decision_version,
    notice_state: row.notice_state,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}
