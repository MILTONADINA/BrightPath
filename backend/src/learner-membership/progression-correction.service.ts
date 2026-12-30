import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LearnerMembershipCorrectionDto } from './dto/learner-membership.dto';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import {
  appealSameReviewer,
  intentReusedWithDifferentRequest,
  membershipResourceNotFound,
  provenNoEffect,
  runMembershipEffect,
} from './learner-membership-errors.helper';
import {
  LearnerMembershipScope,
  LearnerMembershipScopeService,
} from './learner-membership-scope.service';
import { correctionRequestDigest } from './progression-decision.helper';

/**
 * Appends a correction or appeal outcome to a decision (FR-009, FR-012). The
 * original decision row is never edited: the correction links to it, and a
 * changed outcome is carried by a separate later decision that the correction
 * names. An appeal outcome must come from a principal other than the original
 * decider (separation of duties, enforced here at commit).
 */
@Injectable()
export class ProgressionCorrectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopes: LearnerMembershipScopeService,
  ) {}

  async correct(
    tenantId: string,
    actorId: string,
    decisionId: string,
    dto: LearnerMembershipCorrectionDto,
  ) {
    const scope = await this.scopes
      .resolve(
        tenantId,
        actorId,
        dto.kind === 'appeal_outcome'
          ? 'progression.appeal.review'
          : 'progression.correct',
      )
      .catch((error: unknown) => {
        throw provenNoEffect(error);
      });
    const digest = correctionRequestDigest(
      scope.organizationId,
      decisionId,
      dto,
    );
    return runMembershipEffect(
      this.prisma,
      'progression-decision-correct',
      [tenantId, dto.intent_id],
      (tx) => this.correctInTx(tx, scope, decisionId, dto, digest),
    );
  }

  private async correctInTx(
    tx: Prisma.TransactionClient,
    scope: LearnerMembershipScope,
    decisionId: string,
    dto: LearnerMembershipCorrectionDto,
    digest: string,
  ) {
    const replay = await tx.progression_decision_corrections.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: dto.intent_id,
      },
    });
    if (replay) {
      if (replay.request_digest !== digest) {
        throw intentReusedWithDifferentRequest();
      }
      return correctionView(replay);
    }

    const decision = await tx.progression_decisions.findFirst({
      where: {
        id: decisionId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { id: true, learner_id: true, decided_by: true },
    });
    if (!decision) throw membershipResourceNotFound();
    if (
      dto.kind === 'appeal_outcome' &&
      decision.decided_by === scope.actorId
    ) {
      throw appealSameReviewer();
    }
    if (dto.replacement_decision_id) {
      const replacement = await tx.progression_decisions.findFirst({
        where: {
          id: dto.replacement_decision_id,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          learner_id: decision.learner_id,
        },
        select: { id: true },
      });
      if (!replacement) throw membershipResourceNotFound();
    }

    const row = await tx.progression_decision_corrections.create({
      data: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        decision_id: decision.id,
        kind: dto.kind,
        outcome: dto.outcome,
        reason: dto.reason,
        replacement_decision_id: dto.replacement_decision_id ?? null,
        original_decided_by: decision.decided_by,
        decided_by: scope.actorId,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
    });
    await writeLearnerMembershipAudit(
      tx,
      scope,
      'progression.decision.corrected',
      'ProgressionDecisionCorrection',
      row.id,
      {
        decision_id: decision.id,
        kind: row.kind,
        outcome: row.outcome,
        replacement_decision_id: row.replacement_decision_id,
        intent_id: row.intent_id,
      },
    );
    return correctionView(row);
  }
}

function correctionView(row: {
  id: string;
  decision_id: string;
  kind: string;
  outcome: string;
  replacement_decision_id: string | null;
  intent_id: string;
  created_at: Date;
}) {
  return {
    id: row.id,
    decision_id: row.decision_id,
    kind: row.kind,
    outcome: row.outcome,
    replacement_decision_id: row.replacement_decision_id,
    intent_id: row.intent_id,
    created_at: row.created_at.toISOString(),
  };
}
