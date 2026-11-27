import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LearnerMembershipDecisionDto } from './dto/learner-membership.dto';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import {
  evidenceIncomplete,
  intentReusedWithDifferentRequest,
  provenNoEffect,
  runMembershipEffect,
} from './learner-membership-errors.helper';
import {
  LearnerMembershipScope,
  LearnerMembershipScopeService,
} from './learner-membership-scope.service';
import {
  applyDecisionEffect,
  assertLearnerAtLeaf,
  assertNoDeciderConflict,
  assertSourceMembershipActive,
  evidenceGaps,
  loadPolicyInForce,
  localDate,
} from './learner-membership-transition.helper';
import {
  DECISION_SELECT,
  decisionRequestDigest,
  decisionStatusFor,
  decisionView,
} from './progression-decision.helper';

/**
 * Records one human, reasoned progression decision (promote, repeat or
 * graduate; FR-009, FR-014, FR-015, FR-017). The kind is the decider's act:
 * no score, attendance, balance or model value is read, so no data change can
 * promote, repeat or graduate anyone (FR-012). Everything runs in one
 * transaction under an intent lock: replay check, scope and conflict checks,
 * policy binding, the membership effect and the audit fact (FR-003, FR-004).
 */
@Injectable()
export class ProgressionDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopes: LearnerMembershipScopeService,
  ) {}

  async record(
    tenantId: string,
    actorId: string,
    dto: LearnerMembershipDecisionDto,
  ) {
    // A refusal here precedes every write, so it is proven to have no effect.
    const scope = await this.scopes
      .resolve(tenantId, actorId, `progression.${dto.kind}`)
      .catch((error: unknown) => {
        throw provenNoEffect(error);
      });
    const digest = decisionRequestDigest(scope.organizationId, dto);
    return runMembershipEffect(
      this.prisma,
      'progression-decision-record',
      [tenantId, dto.intent_id],
      (tx) => this.recordInTx(tx, scope, dto, digest),
    );
  }

  private async recordInTx(
    tx: Prisma.TransactionClient,
    scope: LearnerMembershipScope,
    dto: LearnerMembershipDecisionDto,
    digest: string,
  ) {
    const replay = await tx.progression_decisions.findFirst({
      // Unique (tenant_id, intent_id); the same intent at another leaf is not
      // found here and its create fails on the unique key (a refused conflict).
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: dto.intent_id,
      },
      select: DECISION_SELECT,
    });
    if (replay) {
      if (replay.request_digest !== digest) {
        throw intentReusedWithDifferentRequest();
      }
      return decisionView(replay, true);
    }

    const effectiveFrom = localDate(dto.effective_from);
    await assertLearnerAtLeaf(tx, scope, dto.learner_id);
    await assertSourceMembershipActive(
      tx,
      scope,
      dto.learner_id,
      dto.source_membership_id,
    );
    const conflictCheckRef = await assertNoDeciderConflict(
      tx,
      scope,
      dto.learner_id,
    );
    const policy = await loadPolicyInForce(
      tx,
      scope,
      dto.policy_version_id,
      effectiveFrom,
    );
    const gaps = evidenceGaps(policy.requiredEvidence, dto.evidence.components);
    if (gaps.length > 0 && dto.kind !== 'graduate') throw evidenceIncomplete();
    const status = decisionStatusFor(dto.kind, gaps, dto.apply_mode);

    const decisionId = randomUUID();
    const effect =
      status === 'effective'
        ? await applyDecisionEffect(tx, scope, {
            id: decisionId,
            kind: dto.kind,
            learnerId: dto.learner_id,
            sourceMembershipId: dto.source_membership_id,
            targetCohortId: dto.target_cohort_id ?? null,
            effectiveFrom,
          })
        : null;

    const row = await tx.progression_decisions.create({
      data: {
        id: decisionId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        learner_id: dto.learner_id,
        kind: dto.kind,
        status,
        apply_mode: dto.apply_mode,
        policy_version_id: policy.id,
        evidence_snapshot_ref: dto.evidence.snapshot_ref,
        evidence_components: dto.evidence
          .components as unknown as Prisma.InputJsonValue,
        evidence_gaps: gaps,
        reason: dto.reason,
        conflict_check_ref: conflictCheckRef,
        effective_from: effectiveFrom,
        target_cohort_id:
          dto.kind === 'graduate' ? null : (dto.target_cohort_id ?? null),
        notice_ref: dto.notice_ref,
        appeal_ref: dto.appeal_ref,
        source_membership_id: dto.source_membership_id,
        result_membership_id: effect?.effectId ?? null,
        decided_by: scope.actorId,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
      select: DECISION_SELECT,
    });

    await writeLearnerMembershipAudit(
      tx,
      scope,
      'progression.decision.recorded',
      'ProgressionDecision',
      row.id,
      {
        kind: row.kind,
        status: row.status,
        policy_version_id: row.policy_version_id,
        evidence_snapshot_ref: row.evidence_snapshot_ref,
        intent_id: row.intent_id,
        effect_id: row.result_membership_id,
      },
    );
    return decisionView(row, true);
  }
}
