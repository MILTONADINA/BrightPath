import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RecordRecruitmentAssessmentDto } from './recruitment-assessment.dto';
import {
  assertScoresCoverCriteria,
  projectAssessment,
  type AssessmentRow,
} from './recruitment-assessment-model.helper';
import { reloadApplication } from './recruitment-application-write.helper';
import {
  evaluateAssessment,
  RECRUITMENT_REFUSAL,
} from './recruitment-policy.helper';
import {
  asStringArray,
  intentDigest,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';

export const ASSESSMENT_OPERATION = 'assessment.record';

/**
 * BPA-RECRUITMENT structured interview scorecards (features/feature-32-recruitment.md
 * FR-005). Each named interviewer records one scorecard per application against
 * the approved criterion revision. Every score key must be an essential criterion
 * of that revision. Accommodations are never written to or read from the scorecard.
 */
@Injectable()
export class RecruitmentAssessmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(
    actor: RequisitionActor,
    applicationId: string,
    dto: RecordRecruitmentAssessmentDto,
  ) {
    const notes = dto.notes ?? null;
    const digest = intentDigest(ASSESSMENT_OPERATION, applicationId, {
      criterion_version: dto.criterion_version,
      scores: dto.scores,
      notes,
    });
    try {
      const row = await this.prisma.$transaction((tx) =>
        this.write(tx, actor, applicationId, dto, digest),
      );
      return projectAssessment(row);
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error;
      const winner = await this.prisma.recruitment_assessments.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (!winner) {
        throw new DomainException(
          ErrorCode.RECRUITMENT_ASSESSMENT_ALREADY_RECORDED,
          'A scorecard was already recorded for this interviewer',
        );
      }
      if (winner.digest !== digest || winner.application_id !== applicationId) {
        throw new DomainException(
          ErrorCode.RECRUITMENT_INTENT_CONFLICT,
          'This intent was already used for a different scorecard',
        );
      }
      return projectAssessment(winner);
    }
  }

  private async write(
    tx: Prisma.TransactionClient,
    actor: RequisitionActor,
    applicationId: string,
    dto: RecordRecruitmentAssessmentDto,
    digest: string,
  ): Promise<AssessmentRow> {
    const prior = await tx.recruitment_assessments.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (prior.digest === digest && prior.application_id === applicationId) {
        return prior;
      }
      throw new DomainException(
        ErrorCode.RECRUITMENT_INTENT_CONFLICT,
        'This intent was already used for a different scorecard',
      );
    }

    const application = await reloadApplication(tx, actor, applicationId);
    const requisition = await tx.recruitment_requisitions.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: application.organization_id,
        id: application.requisition_id,
      },
      select: {
        revision: true,
        reviewer_ids: true,
        conflict_declarations: true,
        essential_criteria: true,
      },
    });
    if (!requisition) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Requisition not found',
      );
    }
    if (!asStringArray(requisition.reviewer_ids).includes(actor.userId)) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_ASSESSMENT_NOT_AUTHORIZED,
        'The actor is not an interviewer for this requisition',
      );
    }
    if (
      asStringArray(requisition.conflict_declarations).includes(actor.userId)
    ) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_ASSESSMENT_REVIEWER_CONFLICTED,
        'The interviewer is declared conflicted',
      );
    }
    const verdict = evaluateAssessment({
      criterionVersion: dto.criterion_version,
      approvedCriterionVersion: requisition.revision,
      scores: dto.scores,
      notes: dto.notes ?? null,
      accommodationNote: null,
    });
    if (!verdict.ok) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_ASSESSMENT_CRITERION_MISMATCH,
        RECRUITMENT_REFUSAL.ASSESSMENT_CRITERION_MISMATCH,
      );
    }
    assertScoresCoverCriteria(
      asStringArray(requisition.essential_criteria),
      dto.scores,
    );
    const existing = await tx.recruitment_assessments.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: application.organization_id,
        application_id: applicationId,
        interviewer_user_id: actor.userId,
      },
      select: { id: true },
    });
    if (existing) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_ASSESSMENT_ALREADY_RECORDED,
        'A scorecard was already recorded for this interviewer',
      );
    }

    const created = await tx.recruitment_assessments.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: application.organization_id,
        application_id: applicationId,
        interviewer_user_id: actor.userId,
        criterion_version: dto.criterion_version,
        scores: dto.scores as Prisma.InputJsonObject,
        notes_minimised: dto.notes ?? null,
        intent_id: dto.intent_id,
        digest,
      },
    });
    await this.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'recruitment_assessment',
        resourceId: created.id,
      },
      { tx },
    );
    return created;
  }
}
