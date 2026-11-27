import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { LearnerMembershipReentryDto } from './dto/learner-membership.dto';
import type { LearnerMembershipReentryResultDto } from './dto/learner-membership-batch-reentry.dto';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import {
  intentReusedWithDifferentRequest,
  reentryPriorInvalid,
  runMembershipEffect,
  transitionConflict,
} from './learner-membership-errors.helper';
import {
  LearnerMembershipScope,
  LearnerMembershipScopeService,
} from './learner-membership-scope.service';
import {
  assertLearnerAtLeaf,
  assertNoDeciderConflict,
  loadCohortWithCapacity,
  loadPolicyInForce,
  localDate,
  openMembership,
} from './learner-membership-transition.helper';

/** Closure reasons after which a learner may re-enter (FR-016). */
export const REENTRY_PRIOR_REASONS: ReadonlySet<string> = new Set([
  'withdrawn',
  'graduated',
]);

/**
 * Creates one new membership after a prior withdrawal or graduation (FR-016,
 * US-22.4). The prior membership is referenced, never reopened or edited.
 * Identity (live learner at this leaf), school, period and capacity (published
 * cohort with room) are revalidated, each refusing with its own coded reason
 * before any write; no guardian, payer, pickup, consent or source-school grant
 * is copied: this service writes no relationship row at all (relationships are
 * re-established through feature 21 once the new membership exists). No
 * score, attendance or balance is read: the re-entry is a human decision bound
 * to the policy version, reason, conflict check and notice.
 */
@Injectable()
export class ProgressionReentryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopes: LearnerMembershipScopeService,
  ) {}

  async reenter(
    tenantId: string,
    actorId: string,
    dto: LearnerMembershipReentryDto,
  ) {
    const scope = await this.scopes.resolve(tenantId, actorId, 'progression.reenter');
    const digest = idempotencyFingerprint('progression-reentry-record', {
      organization_id: scope.organizationId,
      learner_id: dto.learner_id,
      prior_membership_id: dto.prior_membership_id,
      policy_version_id: dto.policy_version_id,
      target_cohort_id: dto.target_cohort_id,
      effective_from: dto.effective_from,
      reason: dto.reason,
      notice_ref: dto.notice_ref,
    });
    return runMembershipEffect(this.prisma, 'progression-reentry-record', [tenantId, dto.intent_id], (tx) =>
      this.reenterInTx(tx, scope, dto, digest),
    );
  }

  private async reenterInTx(
    tx: Prisma.TransactionClient,
    scope: LearnerMembershipScope,
    dto: LearnerMembershipReentryDto,
    digest: string,
  ) {
    const replay = await tx.progression_reentries.findFirst({
      where: { tenant_id: scope.tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.request_digest !== digest || replay.organization_id !== scope.organizationId) {
        throw intentReusedWithDifferentRequest();
      }
      return reentryView(replay);
    }
    // Serialize every re-entry of one learner (different intents included).
    const learnerKey = `learner-membership-learner:${scope.tenantId}:${dto.learner_id}`;
    await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${learnerKey}, 0))`);
    const effectiveFrom = localDate(dto.effective_from);
    await assertLearnerAtLeaf(tx, scope, dto.learner_id);
    const conflictCheckRef = await assertNoDeciderConflict(tx, scope, dto.learner_id);
    const policy = await loadPolicyInForce(tx, scope, dto.policy_version_id, effectiveFrom);

    const prior = await tx.learner_memberships.findFirst({
      where: {
        id: dto.prior_membership_id,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        learner_id: dto.learner_id,
        status: 'closed',
      },
      select: { id: true, closed_reason: true },
    });
    if (!prior || !REENTRY_PRIOR_REASONS.has(prior.closed_reason ?? '')) {
      throw reentryPriorInvalid();
    }
    const active = await tx.learner_memberships.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        learner_id: dto.learner_id,
        status: 'active',
      },
      select: { id: true },
    });
    if (active) throw transitionConflict();
    // A prior is re-entered from at most once: a second successor would fork history.
    const successor = await tx.learner_memberships.findFirst({
      where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, prior_membership_id: prior.id },
      select: { id: true },
    });
    if (successor) throw transitionConflict();

    const cohort = await loadCohortWithCapacity(tx, scope, dto.target_cohort_id);
    const reentryId = randomUUID();
    const membershipId = await openMembership(tx, scope, {
      learnerId: dto.learner_id,
      cohort,
      effectiveFrom,
      priorMembershipId: prior.id,
      decisionId: reentryId,
      origin: 'reentry',
    });
    const row = await tx.progression_reentries.create({
      data: {
        id: reentryId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        learner_id: dto.learner_id,
        prior_membership_id: prior.id,
        result_membership_id: membershipId,
        policy_version_id: policy.id,
        target_cohort_id: cohort.id,
        effective_from: effectiveFrom,
        reason: dto.reason,
        notice_ref: dto.notice_ref,
        conflict_check_ref: conflictCheckRef,
        decided_by: scope.actorId,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
    });
    await writeLearnerMembershipAudit(tx, scope, 'membership.reentered', 'ProgressionReentry', row.id, {
      prior_membership_id: prior.id,
      effect_id: membershipId,
      policy_version_id: policy.id,
      intent_id: dto.intent_id,
    });
    return reentryView(row);
  }
}

function reentryView(row: {
  id: string;
  learner_id: string;
  prior_membership_id: string;
  result_membership_id: string;
  policy_version_id: string;
  target_cohort_id: string;
  effective_from: Date;
  intent_id: string;
  created_at: Date;
}): LearnerMembershipReentryResultDto {
  return {
    id: row.id,
    learner_id: row.learner_id,
    prior_membership_id: row.prior_membership_id,
    effect_id: row.result_membership_id,
    policy_version_id: row.policy_version_id,
    target_cohort_id: row.target_cohort_id,
    effective_from: row.effective_from.toISOString().slice(0, 10),
    intent_id: row.intent_id,
    created_at: row.created_at.toISOString(),
    // Each check above refuses with its own code before any write; reaching
    // here means every one passed. Relationships are never copied.
    revalidation: {
      identity: 'verified',
      school: 'verified',
      period: 'verified',
      capacity: 'verified',
      relationships: 'not_inherited',
    },
  };
}
