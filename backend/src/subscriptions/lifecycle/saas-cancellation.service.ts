import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  cancellationConsequences,
  semanticDigest,
  validateCancellationEffectiveAt,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';
import { TENANT_CANCELLABLE_STATUSES } from '../../entitlements/subscription-cancel.helper';
import { lockAndAssertCancellation } from './saas-cancellation-authority.helper';
import type { SaasLifecycleCancellationDto } from './dto/saas-lifecycle.dto';
import {
  advanceSubscription,
  dbNow,
  loadEffectivePolicy,
  loadIntentFacts,
  loadSubscriptionForTenant,
  recordTransition,
  SERIALIZABLE,
  type LifecycleActor,
  type Tx,
} from './saas-lifecycle-store.helper';
import {
  intentReuseConflict,
  transitionRefused,
} from './saas-lifecycle-view.helper';

type CancellationRow = Awaited<
  ReturnType<Tx['subscription_cancellations']['findFirstOrThrow']>
>;

/**
 * Feature 93 cancellation (US-93.6, FR-011, FR-012).
 *
 * Stops only future service at an explicit effective instant, as one
 * idempotent transition: a replay with the same intent_id returns the one
 * record; a second cancellation returns the first record. The record states
 * billing consequences per currency in exact decimals - nothing is refunded
 * or forgiven - and pending intents stay reconcilable. The tenant and its data
 * are never archived or deleted.
 */
@Injectable()
export class SaasCancellationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  cancel(
    tenantId: string,
    dto: SaasLifecycleCancellationDto,
    actor: LifecycleActor,
    sessionId: string | null,
  ) {
    const digest = semanticDigest({
      effective_at: dto.effective_at,
      reason: dto.reason,
    });
    let wrote = false;
    return this.prisma
      .$transaction(async (tx) => {
        const sub = await loadSubscriptionForTenant(tx, tenantId);
        // Before the stored answers too: they pass the same live read.
        await lockAndAssertCancellation(tx, {
          tenantId: sub.tenant_id,
          subscriptionId: sub.id,
          actorUserId: actor.userId as string,
          sessionId,
        });
        const byIntent = await tx.subscription_cancellations.findFirst({
          where: { tenant_id: sub.tenant_id, intent_id: dto.intent_id },
        });
        if (byIntent) {
          // The intent is this person's, for this content.
          if (
            byIntent.request_digest !== digest ||
            byIntent.actor_user_id !== actor.userId
          )
            throw intentReuseConflict();
          return this.view(byIntent, true);
        }
        const prior = await tx.subscription_cancellations.findFirst({
          where: { tenant_id: sub.tenant_id, subscription_id: sub.id },
          orderBy: { created_at: 'desc' },
        });
        if (prior && sub.cancel_at_period_end === true)
          return this.view(prior, true);
        if (
          !(TENANT_CANCELLABLE_STATUSES as readonly string[]).includes(
            sub.status,
          )
        ) {
          throw transitionRefused(['STATE_NOT_CANCELLABLE']);
        }

        const now = await dbNow(tx);
        const effectiveAt = new Date(dto.effective_at);
        const policy = await loadEffectivePolicy(tx, sub.tenant_id, now);
        const timeRefusal = validateCancellationEffectiveAt(
          effectiveAt,
          now,
          policy,
        );
        if (timeRefusal) {
          throw new DomainException(
            ErrorCode.SUBSCRIPTION_EFFECTIVE_TIME_INVALID,
            'The effective time is not permitted.',
            {
              refusals: [timeRefusal],
            },
          );
        }
        if (sub.current_period_end && effectiveAt > sub.current_period_end) {
          throw new DomainException(
            ErrorCode.SUBSCRIPTION_EFFECTIVE_TIME_INVALID,
            'The effective time is after the service end.',
            {
              refusals: ['EFFECTIVE_AFTER_SERVICE_END'],
            },
          );
        }

        const consequences = cancellationConsequences(
          await loadIntentFacts(tx, sub),
        );
        const toVersion = await advanceSubscription(
          tx,
          sub,
          dto.base_version,
          {
            status: 'cancelled',
            cancel_at_period_end: true,
            cancelled_at: now,
            current_period_end: effectiveAt,
          },
          now,
        );
        wrote = true; // a stale version above changed no row
        const record = await tx.subscription_cancellations.create({
          data: {
            tenant_id: sub.tenant_id,
            subscription_id: sub.id,
            intent_id: dto.intent_id,
            request_digest: digest,
            effective_at: effectiveAt,
            requested_at: now,
            reason: dto.reason,
            base_version: dto.base_version,
            actor_user_id: actor.userId,
            actor_kind: actor.kind,
            consequences: {
              currencies: consequences.map((c) => ({ ...c })),
              refund_row: 'BP-PAYMENT-REFUND-001 disabled',
            } satisfies Prisma.InputJsonObject,
          },
        });
        await recordTransition(tx, this.audit, sub, actor, {
          transition: 'cancelled',
          fromStatus: sub.status,
          toStatus: 'cancelled',
          fromVersion: dto.base_version,
          toVersion,
          intentId: dto.intent_id,
        });
        return this.view(record, false);
      }, SERIALIZABLE)
      .catch((error: unknown) => {
        // A refusal before the first write releases the key.
        if (!wrote && error instanceof DomainException)
          Object.assign(error, { provenNoEffect: true });
        // BM-287: the database's own refusal (authority lost under the lock)
        // is a 403, not an internal error.
        if (
          !(error instanceof ForbiddenException) &&
          String(error).includes('SAAS.PLAN.CANCELLATION_NOT_GRANTED')
        )
          throw new ForbiddenException('SAAS.PLAN.CANCELLATION_NOT_GRANTED');
        throw error;
      });
  }

  private view(record: CancellationRow, replayed: boolean) {
    return {
      id: record.id,
      subscription_id: record.subscription_id,
      intent_id: record.intent_id,
      effective_at: record.effective_at.toISOString(),
      reason: record.reason,
      billing_consequences: record.consequences,
      tenant_retained: true,
      replayed,
    };
  }
}
