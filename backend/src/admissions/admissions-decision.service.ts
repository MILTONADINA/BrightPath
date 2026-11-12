import { Inject, Injectable, Optional } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  ADMISSIONS_DECISION_CANDIDATES,
  AdmissionsDecisionCandidateSource,
  assertCurrentBasis,
  assertDeciderNotConflicted,
  assertHumanReasonBasis,
  assertSameDecision,
  decisionDuplicate,
  DecisionView,
  evaluateCandidates,
  loadDecidableApplication,
  scoreEvidenceRecord,
  StoredDecision,
  toDecisionView,
} from './admissions-decision-helper';
import { recordAdmissionFact } from './admissions-fact.helper';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import { isUniqueViolation } from './admissions-write-error.helper';
import { RecordDecisionDto } from './dto/record-decision.dto';

export type { DecisionView } from './admissions-decision-helper';

/**
 * BP-ADMISSION-DECIDE-001 (FR-004). Records one human decision and its reasons.
 * A conflicted decider and a score-only basis are refused before anything is
 * written. The application version is checked before the transaction; the
 * capacity and policy versions the packet showed are re-read inside it, so a
 * capacity or policy change after the packet was read is STALE (409).
 * The decision is immutable (database trigger) and the application moves
 * UNDER_REVIEW -> DECIDED by compare-and-set on its version, in one transaction
 * with the audit and outbox fact. No enrolment, offer, payment read or notice is
 * created here; notice delivery is the outbox relay's external work.
 */
@Injectable()
export class AdmissionsDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
    @Optional()
    @Inject(ADMISSIONS_DECISION_CANDIDATES)
    private readonly candidates?: AdmissionsDecisionCandidateSource,
  ) {}

  async recordDecision(
    tenantId: string,
    applicationId: string,
    dto: RecordDecisionDto,
    deciderId: string,
  ): Promise<DecisionView> {
    const organizationId = dto.organization_id;
    await this.scope.assert(
      tenantId,
      deciderId,
      organizationId,
      'admissions.decide',
      'Application not found.',
    );
    await assertDeciderNotConflicted(
      this.prisma,
      { tenantId, organizationId, applicationId, deciderId },
      dto.conflict_declaration,
    );
    assertHumanReasonBasis(dto.reasons, dto.score_evidence ?? null);

    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.replay(replay, tenantId, applicationId, dto);

    const application = await loadDecidableApplication(
      this.prisma,
      { tenantId, organizationId, applicationId },
      dto.base_versions,
    );
    const score = scoreEvidenceRecord(dto.score_evidence);
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const basis = await assertCurrentBasis(
          tx,
          { tenantId, organizationId },
          dto.base_versions,
        );
        const created = await tx.admission_decisions.create({
          data: {
            tenant_id: tenantId,
            organization_id: organizationId,
            application_id: applicationId,
            decided_by: deciderId,
            outcome: dto.outcome,
            reasons: dto.reasons,
            base_versions: { ...basis },
            ...(score ? { score_evidence: { ...score } } : {}),
            intent_id: dto.intent_id,
          },
        });
        const moved = await tx.admission_applications.updateMany({
          where: {
            id: applicationId,
            tenant_id: tenantId,
            organization_id: organizationId,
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
        // Identifiers, state names and versions only (FR-020): no reasons, score
        // or applicant data in the audit or outbox fact.
        await recordAdmissionFact(
          tx,
          this.audit,
          {
            tenantId,
            userId: deciderId,
            action: 'CREATE',
            resourceType: 'AdmissionDecision',
            resourceId: created.id,
            schoolId: organizationId,
            changes: {
              outcome: dto.outcome,
              decision_version: created.decision_version,
            },
          },
          'ADMISSION_DECISION_RECORDED',
        );
        return created as StoredDecision;
      });
      return this.present(row, tenantId);
    } catch (error) {
      if (isUniqueViolation(error)) {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.replay(winner, tenantId, applicationId, dto);
        throw decisionDuplicate();
      }
      throw error;
    }
  }

  private async findReplay(
    tenantId: string,
    intentId: string,
  ): Promise<StoredDecision | null> {
    const row = await this.prisma.admission_decisions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    return (row as StoredDecision | null) ?? null;
  }

  private replay(
    row: StoredDecision,
    tenantId: string,
    applicationId: string,
    dto: RecordDecisionDto,
  ): Promise<DecisionView> {
    assertSameDecision(row, applicationId, dto);
    return this.present(row, tenantId);
  }

  private async present(
    row: StoredDecision,
    tenantId: string,
  ): Promise<DecisionView> {
    const warning = await evaluateCandidates(
      this.candidates,
      tenantId,
      row.organization_id,
      row.application_id,
    );
    return toDecisionView(row, warning);
  }
}
