import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import {
  evaluatePastDueEntry,
  evaluatePastDueExit,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';
import { feature93Metrics } from '../release/release-operation-metrics.helper';
import type { SaasLifecyclePastDueDto } from './dto/saas-lifecycle.dto';
import { SaasProviderHealthAdapter } from './saas-provider-health.adapter';
import {
  advanceSubscription,
  auditRefusal,
  dbNow,
  findTransitionByIntent,
  loadEffectivePolicy,
  loadIntentFacts,
  loadSubscriptionById,
  recordTransition,
  SERIALIZABLE,
  type LifecycleActor,
} from './saas-lifecycle-store.helper';
import { transitionRefused } from './saas-lifecycle-view.helper';

/**
 * Feature 93 past-due entry and exit (US-93.5, FR-009, FR-010).
 *
 * Both are recorded transitions under the effective signed policy version
 * with evidence. Database time and the policy's skew tolerance decide the
 * grace boundary. Without a policy version (O-93-1: none is signed for
 * release 1) entry is refused. A refusal changes nothing and is audited by id.
 * Retained data is never deleted; minimum rights are enforced by the
 * allowlist in the policy helper.
 */
@Injectable()
export class SaasPastDueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly providerHealth: SaasProviderHealthAdapter,
  ) {}

  async enter(
    subscriptionId: string,
    dto: SaasLifecyclePastDueDto,
    actor: LifecycleActor,
  ) {
    const outcome = await this.prisma.$transaction(async (tx) => {
      const sub = await loadSubscriptionById(tx, subscriptionId);
      const replay = await findTransitionByIntent(
        tx,
        sub,
        dto.intent_id,
        'past_due_entered',
      );
      if (replay)
        return { sub, refusals: [] as string[], toVersion: replay.to_version };
      const now = await dbNow(tx);
      const policy = await loadEffectivePolicy(tx, sub.tenant_id, now);
      const decision = evaluatePastDueEntry({
        status: sub.status,
        policy: policy && policy.id === dto.policy_id ? policy : null,
        dbNow: now,
        periodEnd: sub.current_period_end,
        intents: await loadIntentFacts(tx, sub),
        providerHealth: await this.providerHealth.health(sub.tenant_id),
        nonCollectionEvidenceRef: dto.evidence_ref,
      });
      if (!decision.allowed)
        return { sub, refusals: decision.refusals as string[] };
      const toVersion = await advanceSubscription(
        tx,
        sub,
        dto.base_version,
        { status: 'past_due' },
        now,
      );
      await recordTransition(tx, this.audit, sub, actor, {
        transition: 'past_due_entered',
        fromStatus: sub.status,
        toStatus: 'past_due',
        fromVersion: dto.base_version,
        toVersion,
        policyId: dto.policy_id,
        evidenceRef: dto.evidence_ref,
        intentId: dto.intent_id,
      });
      return { sub, refusals: [] as string[], toVersion };
    }, SERIALIZABLE);
    if (outcome.refusals.length) {
      await auditRefusal(this.audit, outcome.sub, actor, 'past_due_refused');
      throw transitionRefused(outcome.refusals);
    }
    feature93Metrics.past_due_entered_total += 1;
    return {
      subscription_id: outcome.sub.id,
      status: 'past_due',
      version: outcome.toVersion,
    };
  }

  async clear(
    subscriptionId: string,
    dto: SaasLifecyclePastDueDto,
    actor: LifecycleActor,
  ) {
    const outcome = await this.prisma.$transaction(async (tx) => {
      const sub = await loadSubscriptionById(tx, subscriptionId);
      const replay = await findTransitionByIntent(
        tx,
        sub,
        dto.intent_id,
        'past_due_cleared',
      );
      if (replay)
        return { sub, refusals: [] as string[], toVersion: replay.to_version };
      const now = await dbNow(tx);
      const policy = await loadEffectivePolicy(tx, sub.tenant_id, now);
      const decision = evaluatePastDueExit({
        status: sub.status,
        intents: await loadIntentFacts(tx, sub),
        settlementEvidenceRef: dto.evidence_ref,
      });
      const refusals = [...decision.refusals];
      if (!policy || policy.id !== dto.policy_id)
        refusals.push('POLICY_ABSENT');
      if (refusals.length) return { sub, refusals };
      const toVersion = await advanceSubscription(
        tx,
        sub,
        dto.base_version,
        { status: 'active' },
        now,
      );
      await recordTransition(tx, this.audit, sub, actor, {
        transition: 'past_due_cleared',
        fromStatus: sub.status,
        toStatus: 'active',
        fromVersion: dto.base_version,
        toVersion,
        policyId: dto.policy_id,
        evidenceRef: dto.evidence_ref,
        intentId: dto.intent_id,
      });
      return { sub, refusals: [] as string[], toVersion };
    }, SERIALIZABLE);
    if (outcome.refusals.length) {
      await auditRefusal(
        this.audit,
        outcome.sub,
        actor,
        'past_due_clear_refused',
      );
      throw transitionRefused(outcome.refusals);
    }
    return {
      subscription_id: outcome.sub.id,
      status: 'active',
      version: outcome.toVersion,
    };
  }
}
