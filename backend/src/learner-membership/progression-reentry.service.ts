import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { LearnerMembershipReentryDto } from './dto/learner-membership.dto';
import { runMembershipEffect } from './learner-membership-errors.helper';
import { LearnerMembershipScopeService } from './learner-membership-scope.service';
import { reenterInTx } from './progression-reentry-tx.helper';

export { REENTRY_PRIOR_REASONS } from './progression-reentry-tx.helper';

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
    const scope = await this.scopes.resolve(
      tenantId,
      actorId,
      'progression.reenter',
    );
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
    return runMembershipEffect(
      this.prisma,
      'progression-reentry-record',
      [tenantId, dto.intent_id],
      (tx) => reenterInTx(tx, scope, dto, digest),
    );
  }
}
