import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RecordRecruitmentDecisionDto } from './recruitment-decision.dto';
import {
  applicationEvidenceDigest,
  decisionIntentDigest,
  DECISION_OPERATION,
  decisionRefusal,
  projectDecision,
  type DecisionRow,
} from './recruitment-decision-model.helper';
import { checksForDecision } from './recruitment-check-model.helper';
import { reloadApplication } from './recruitment-application-write.helper';
import {
  assertRecruitmentGrantNow,
  refuseOwnCase,
} from './recruitment-live-grant.helper';
import {
  asStringArray,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';
import {
  evaluateDecision,
  RECRUITMENT_REFUSAL,
} from './recruitment-policy.helper';
import { APPLICATION_STATUS } from './recruitment-application-model.helper';
import { recruitmentRefusal } from './recruitment-refusal.helper';

/**
 * BPA-RECRUITMENT human decision (features/feature-32-recruitment.md FR-016,
 * FR-017). An authorized, conflict-checked reviewer records one decision against
 * the exact application version, evidence digest and criteria revision. Stale
 * evidence, a conflicted or unauthorized reviewer and a second decision are
 * refused without overwriting the stored decision. A retry with the same intent
 * returns that decision. Recording a decision creates no offer, employment,
 * grant or notice.
 */
@Injectable()
export class RecruitmentDecisionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(
    actor: RequisitionActor,
    applicationId: string,
    dto: RecordRecruitmentDecisionDto,
  ) {
    const digest = decisionIntentDigest(applicationId, {
      application_version: dto.application_version,
      criteria_revision: dto.criteria_revision,
      evidence_digest: dto.evidence_digest,
      outcome: dto.outcome,
      reasons: dto.reasons,
    });
    try {
      const row = await this.prisma.$transaction((tx) =>
        this.write(tx, actor, applicationId, dto, digest),
      );
      return projectDecision(row);
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error;
      // A concurrent request won the unique row: same intent replays, a different decision is refused.
      const winner = await this.prisma.recruitment_decisions.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (!winner) {
        throw new DomainException(
          ErrorCode.RECRUITMENT_DECISION_CONCURRENT,
          'Another decision was recorded for this application',
        );
      }
      return projectDecision(winner);
    }
  }

  private async write(
    tx: Prisma.TransactionClient,
    actor: RequisitionActor,
    applicationId: string,
    dto: RecordRecruitmentDecisionDto,
    digest: string,
  ): Promise<DecisionRow> {
    const prior = await tx.recruitment_decisions.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (
        prior.digest === digest &&
        prior.application_id === applicationId &&
        prior.reviewer_user_id === actor.userId
      ) {
        await assertRecruitmentGrantNow(
          tx,
          actor,
          prior.organization_id,
          'recruitment.decision.record',
        );
        return prior;
      }
      throw new DomainException(
        ErrorCode.RECRUITMENT_INTENT_CONFLICT,
        'This intent was already used for a different decision',
      );
    }

    const application = await reloadApplication(tx, actor, applicationId);
    await assertRecruitmentGrantNow(
      tx,
      actor,
      application.organization_id,
      'recruitment.decision.record',
    );
    await refuseOwnCase(tx, actor, application);
    if (application.status === APPLICATION_STATUS.WITHDRAWN) {
      // The applicant withdrew: processing stops (FR-013); existing decisions stay as records.
      throw recruitmentRefusal({
        ok: false,
        reason: RECRUITMENT_REFUSAL.APPLICATION_WITHDRAWN,
      });
    }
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
      },
    });
    if (!requisition) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Requisition not found',
      );
    }
    const evidence = await checksForDecision(
      tx,
      actor.tenantId,
      application.organization_id,
      applicationId,
    );
    const existing = await tx.recruitment_decisions.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: application.organization_id,
        application_id: applicationId,
      },
      select: { id: true },
    });
    const verdict = evaluateDecision({
      actorIsHuman: true,
      actorHasDecideCapability: asStringArray(
        requisition.reviewer_ids,
      ).includes(actor.userId),
      actorConflicted: asStringArray(
        requisition.conflict_declarations,
      ).includes(actor.userId),
      applicationVersion: dto.application_version,
      currentApplicationVersion: application.version,
      evidenceDigest: dto.evidence_digest,
      currentEvidenceDigest: applicationEvidenceDigest(
        application,
        evidence.usable.map((check) => check.id),
      ),
      criteriaVersion: dto.criteria_revision,
      currentCriteriaVersion: requisition.revision,
      reasons: dto.reasons,
      decisionAlreadyRecorded: existing !== null,
    });
    if (!verdict.ok) throw decisionRefusal(verdict);

    const created = await tx.recruitment_decisions.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: application.organization_id,
        application_id: applicationId,
        application_version: dto.application_version,
        requisition_id: application.requisition_id,
        criteria_revision: dto.criteria_revision,
        evidence_digest: dto.evidence_digest,
        reviewer_user_id: actor.userId,
        outcome: dto.outcome,
        reasons: dto.reasons,
        intent_id: dto.intent_id,
        digest,
      },
    });
    await this.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'recruitment_decision',
        resourceId: created.id,
        schoolId: application.organization_id,
        changes: { operation: DECISION_OPERATION },
      },
      { tx },
    );
    return created;
  }
}
