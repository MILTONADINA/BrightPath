import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireLiveRuleDuty } from '../institution-rules/institution-rule-duty.helper';
import { evaluateCertification } from '../institution-rules/institution-rules-decision.helper';
import {
  auditInstitutionRule,
  type Db,
  type InstitutionRulesContext,
} from '../institution-rules/institution-rules-scope.helper';
import { selectedCertificationInputs } from '../institution-rules/institution-rules-selection.helper';
import type {
  InstitutionRulesCertificationDecisionDto,
  InstitutionRulesCertificationDecisionResponseDto,
} from './dto/tvet-certification-decision.dto';
import {
  alreadyDecided,
  CERTIFICATION_ASSESSMENT_SELECT,
  evidenceTerm,
  intentReused,
  storedDecision,
  toDecisionResponse,
} from './tvet-certification-decision.helper';

const DUTY = 'tvet.certification_decision.record';

type AssessmentRow = Prisma.competency_assessmentsGetPayload<{
  select: typeof CERTIFICATION_ASSESSMENT_SELECT;
}>;

/**
 * Feature 62 FR-007 (BP-BLUEPRINT-0499-001): binds one competency assessment
 * to the EXACT certification rule version of its unit's programme and stores
 * the decision that rule produced. The rule, its regulator authority version
 * and its vocabulary version are loaded tenant- AND leaf-predicated; nothing
 * is defaulted (no latest rule, no NITA, no "both competent" composition).
 * Evidence is the assessor's recorded theory/practical terms, which must be
 * terms of the bound vocabulary version or the decision refuses (422).
 * A decision is recorded once (a DB trigger makes it immutable); the same
 * intent replays it, anything else is 409. The audit row is written in the
 * same transaction as the decision.
 */
@Injectable()
export class TvetCertificationDecisionService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    ctx: InstitutionRulesContext,
    assessmentId: string,
    dto: InstitutionRulesCertificationDecisionDto,
  ): Promise<InstitutionRulesCertificationDecisionResponseDto> {
    const row = await this.findInLeaf(this.prisma, ctx, assessmentId);
    if (row.certification_rule_version_id !== null) {
      if (
        row.certification_intent_id === dto.intent_id &&
        row.certification_rule_version_id === dto.certification_rule_version_id
      ) {
        return this.replay(ctx, row);
      }
      alreadyDecided();
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        await requireLiveRuleDuty(tx, ctx, DUTY);
        const current = await this.findInLeaf(tx, ctx, assessmentId);
        if (current.certification_rule_version_id !== null) alreadyDecided();
        const inputs = await selectedCertificationInputs(
          tx,
          ctx,
          current.competency_units.program_id,
          dto.certification_rule_version_id,
        );
        const decision = evaluateCertification({
          ...inputs,
          evidence: {
            theory: evidenceTerm(current.theory_result),
            practical: evidenceTerm(current.practical_result),
          },
        });
        const decidedAt = new Date();
        const { count } = await tx.competency_assessments.updateMany({
          where: {
            id: assessmentId,
            tenant_id: ctx.tenantId,
            certification_rule_version_id: null,
          },
          data: {
            certification_organization_id: ctx.organizationId,
            certification_rule_version_id:
              decision.certification_rule_version_id,
            certification_outcome: decision.outcome,
            certification_result_term: decision.result_term,
            certification_missing_evidence: decision.missing_evidence,
            certification_decided_at: decidedAt,
            certification_decided_by: ctx.userId,
            certification_intent_id: dto.intent_id,
          },
        });
        if (count !== 1) alreadyDecided();
        await auditInstitutionRule(
          tx,
          ctx,
          'competency_assessment.certification.decided',
          'competency_assessments',
          assessmentId,
          { ...decision },
        );
        return toDecisionResponse(
          assessmentId,
          ctx.organizationId,
          decision,
          decidedAt,
          false,
        );
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        intentReused();
      }
      throw error;
    }
  }

  /** The assessment, only when its unit's programme is in this tenant AND leaf. */
  private async findInLeaf(
    db: Db,
    ctx: InstitutionRulesContext,
    assessmentId: string,
  ): Promise<AssessmentRow> {
    const row = await db.competency_assessments.findFirst({
      where: {
        id: assessmentId,
        tenant_id: ctx.tenantId,
        competency_units: {
          tenant_id: ctx.tenantId,
          programs: {
            tenant_id: ctx.tenantId,
            organization_id: ctx.organizationId,
          },
        },
      },
      select: CERTIFICATION_ASSESSMENT_SELECT,
    });
    if (!row) throw new NotFoundException('Not found');
    return row;
  }

  private async replay(
    ctx: InstitutionRulesContext,
    row: AssessmentRow,
  ): Promise<InstitutionRulesCertificationDecisionResponseDto> {
    if (
      row.certification_rule_version_id === null ||
      row.certification_organization_id !== ctx.organizationId
    ) {
      throw new NotFoundException('Not found');
    }
    await this.prisma.$transaction((tx) => requireLiveRuleDuty(tx, ctx, DUTY));
    const rule = await this.prisma.certification_rule_versions.findFirst({
      where: {
        id: row.certification_rule_version_id,
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
      },
      select: {
        id: true,
        regulator_authority_version_id: true,
        accreditor_vocabulary_version_id: true,
      },
    });
    if (!rule) throw new NotFoundException('Not found');
    return toDecisionResponse(
      row.id,
      ctx.organizationId,
      storedDecision(row, rule),
      row.certification_decided_at ?? new Date(0),
      true,
    );
  }
}
