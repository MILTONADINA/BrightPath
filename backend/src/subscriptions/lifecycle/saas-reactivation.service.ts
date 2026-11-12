import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  semanticDigest,
  type ReactivationBlocker,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';
import type { SaasLifecycleReactivationDto } from './dto/saas-lifecycle.dto';
import { SaasReactivationDependencyAdapter } from './saas-reactivation-dependency.adapter';
import {
  evaluateReactivationAt,
  isReactivatable,
  readReactivationEligibility,
} from './saas-reactivation-eligibility.helper';
import {
  advanceSubscription,
  auditRefusal,
  loadSubscriptionById,
  recordTransition,
  SERIALIZABLE,
  type LifecycleActor,
  type SubscriptionRow,
} from './saas-lifecycle-store.helper';
import {
  intentReuseConflict,
  termView,
  transitionRefused,
} from './saas-lifecycle-view.helper';

export { REACTIVATABLE_STATUSES } from './saas-reactivation-eligibility.helper';

/**
 * Feature 93 reactivation (US-93.7, FR-013, FR-014).
 *
 * Eligibility is re-evaluated at request time. Any blocker refuses with the
 * full itemized list and no state change (the refusal is audited by id only).
 * Success appends a new term under the newly approved terms, a reactivation
 * fact and a transition row; it never rewrites earlier terms, intents or
 * cancellations. Service resumes when the new term's intent settles.
 * Idempotent by intent_id.
 */
@Injectable()
export class SaasReactivationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly dependencies: SaasReactivationDependencyAdapter,
  ) {}

  /** FR-013 read-only evaluation: same path as reactivate(), no state change. */
  eligibility(subscriptionId: string, newTermsRef: string | null) {
    return this.prisma.$transaction((tx) =>
      readReactivationEligibility(
        tx,
        this.dependencies,
        subscriptionId,
        newTermsRef,
      ),
    );
  }

  async reactivate(
    subscriptionId: string,
    dto: SaasLifecycleReactivationDto,
    actor: LifecycleActor,
  ) {
    const { intent_id: _intent, base_version: _version, ...terms } = dto;
    const digest = semanticDigest({ subscriptionId, ...terms });
    const outcome = await this.prisma.$transaction(async (tx) => {
      const sub = await loadSubscriptionById(tx, subscriptionId);
      const replay = await tx.subscription_reactivations.findFirst({
        where: { tenant_id: sub.tenant_id, intent_id: dto.intent_id },
      });
      if (replay) {
        if (replay.request_digest !== digest) throw intentReuseConflict();
        const term = await tx.subscription_terms.findFirstOrThrow({
          where: { id: replay.new_term_id, tenant_id: sub.tenant_id },
        });
        return {
          sub,
          blockers: [] as ReactivationBlocker[],
          term,
          replayed: true,
        };
      }
      if (!isReactivatable(sub.status)) {
        throw transitionRefused(['STATE_NOT_REACTIVATABLE']);
      }
      const { now, blockers } = await evaluateReactivationAt(
        tx,
        this.dependencies,
        sub,
        dto.new_terms_ref,
      );
      if (blockers.length)
        return { sub, blockers, term: null, replayed: false };
      const term = await this.appendTerm(tx, sub, dto, digest, actor, now);
      return { sub, blockers, term, replayed: false };
    }, SERIALIZABLE);

    if (outcome.blockers.length) {
      await auditRefusal(
        this.audit,
        outcome.sub,
        actor,
        'reactivation_refused',
      );
      throw new DomainException(
        ErrorCode.SUBSCRIPTION_REACTIVATION_BLOCKED,
        'Reactivation is blocked.',
        {
          blockers: outcome.blockers,
        },
      );
    }
    return {
      subscription_id: outcome.sub.id,
      status: 'reactivation_pending',
      term: termView(outcome.term!),
      replayed: outcome.replayed,
    };
  }

  private async appendTerm(
    tx: Prisma.TransactionClient,
    sub: SubscriptionRow,
    dto: SaasLifecycleReactivationDto,
    digest: string,
    actor: LifecycleActor,
    now: Date,
  ) {
    const previous = await tx.subscription_terms.findFirst({
      where: { tenant_id: sub.tenant_id, subscription_id: sub.id },
      orderBy: { term_no: 'desc' },
      select: { term_no: true },
    });
    const toVersion = await advanceSubscription(
      tx,
      sub,
      dto.base_version,
      { status: 'reactivation_pending', cancel_at_period_end: false },
      now,
    );
    const term = await tx.subscription_terms.create({
      data: {
        tenant_id: sub.tenant_id,
        subscription_id: sub.id,
        term_no: (previous?.term_no ?? 0) + 1,
        starts_at: new Date(dto.starts_at),
        ends_at: new Date(dto.ends_at),
        plan_version_id: dto.plan_version_id,
        price_version_id: dto.price_version_id,
        currency: dto.currency,
        amount: new Prisma.Decimal(dto.amount),
        status: 'pending_collection',
        source: 'reactivation',
        intent_id: dto.intent_id,
        request_digest: digest,
        created_by: actor.userId,
      },
    });
    await tx.collection_intents.create({
      data: {
        tenant_id: sub.tenant_id,
        subscription_id: sub.id,
        term_id: term.id,
        amount: term.amount,
        currency: term.currency,
        method: 'manual',
        status: 'pending',
        effect_id: randomUUID(),
      },
    });
    await tx.subscription_reactivations.create({
      data: {
        tenant_id: sub.tenant_id,
        subscription_id: sub.id,
        intent_id: dto.intent_id,
        request_digest: digest,
        new_terms_ref: dto.new_terms_ref,
        new_term_id: term.id,
        actor_user_id: actor.userId,
      },
    });
    await recordTransition(tx, this.audit, sub, actor, {
      transition: 'reactivated',
      fromStatus: sub.status,
      toStatus: 'reactivation_pending',
      fromVersion: dto.base_version,
      toVersion,
      intentId: dto.intent_id,
    });
    return term;
  }
}
