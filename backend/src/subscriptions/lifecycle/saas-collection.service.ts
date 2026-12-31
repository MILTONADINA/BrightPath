import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  canReconcileIntent,
  termActivatesOnReconcile,
  type CollectionIntentStatus,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';
import { feature93Metrics } from '../release/release-operation-metrics.helper';
import type { SaasLifecycleReconcileDto } from './dto/saas-lifecycle.dto';
import {
  advanceSubscription,
  dbNow,
  loadSubscriptionById,
  recordTransition,
  SERIALIZABLE,
  type LifecycleActor,
  type SubscriptionRow,
  type Tx,
} from './saas-lifecycle-store.helper';
import { intentView, transitionRefused } from './saas-lifecycle-view.helper';

/**
 * Feature 93 collection-intent reconciliation (FR-008, FR-012, US-93.4).
 *
 * A callback or manual confirmation is matched to the one intent of its term
 * by subscription, tenant (from the subscription row) and effect_id; a
 * mismatch is rejected and never creates a term. A duplicate callback with the
 * already-recorded outcome converges. Settlement requires evidence and the
 * exact amount and currency of the intent. A pending intent stays reconcilable
 * after cancellation; a settlement that lands after cancellation is recorded
 * but does not extend service (refund is a separate, disabled row).
 */
@Injectable()
export class SaasCollectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  reconcile(
    subscriptionId: string,
    intentId: string,
    dto: SaasLifecycleReconcileDto,
    actor: LifecycleActor,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const sub = await loadSubscriptionById(tx, subscriptionId);
      const intent = await tx.collection_intents.findFirst({
        where: {
          id: intentId,
          tenant_id: sub.tenant_id,
          subscription_id: sub.id,
        },
      });
      if (!intent) {
        throw new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'Collection intent not found',
        );
      }
      if (intent.effect_id !== dto.effect_id) {
        throw new DomainException(
          ErrorCode.SUBSCRIPTION_EFFECT_MISMATCH,
          'The effect does not belong to this collection intent.',
        );
      }
      const from = intent.status as CollectionIntentStatus;
      if (from === dto.outcome) {
        feature93Metrics.renewal_duplicate_converged_total += 1;
        return { collection_intent: intentView(intent), converged: true };
      }
      if (!canReconcileIntent(from, dto.outcome)) {
        throw transitionRefused(['INTENT_EDGE_INVALID']);
      }
      if (dto.outcome === 'settled') this.assertExactSettlement(intent, dto);

      const now = await dbNow(tx);
      const { count } = await tx.collection_intents.updateMany({
        where: {
          id: intent.id,
          tenant_id: sub.tenant_id,
          version: intent.version,
        },
        data: {
          status: dto.outcome,
          evidence_ref: dto.evidence_ref ?? intent.evidence_ref,
          provider_ref: dto.provider_ref ?? intent.provider_ref,
          settled_amount:
            dto.outcome === 'settled'
              ? new Prisma.Decimal(dto.settled_amount!)
              : null,
          reconciled_at: now,
          reconciled_by: actor.userId,
          version: { increment: 1 },
          updated_at: now,
        },
      });
      if (count !== 1) {
        throw new DomainException(
          ErrorCode.SUBSCRIPTION_STALE_VERSION,
          'The intent changed; reload.',
        );
      }
      await this.applyTermOutcome(tx, sub, intent.term_id, dto, actor, now);
      const updated = await tx.collection_intents.findFirstOrThrow({
        where: { id: intent.id, tenant_id: sub.tenant_id },
      });
      return { collection_intent: intentView(updated), converged: false };
    }, SERIALIZABLE);
  }

  private assertExactSettlement(
    intent: { amount: Prisma.Decimal; currency: string },
    dto: SaasLifecycleReconcileDto,
  ): void {
    const refusals: string[] = [];
    if (!dto.evidence_ref) refusals.push('EVIDENCE_REQUIRED');
    if (
      !dto.settled_amount ||
      !new Prisma.Decimal(dto.settled_amount).equals(intent.amount)
    )
      refusals.push('AMOUNT_MISMATCH');
    if (dto.currency !== intent.currency) refusals.push('CURRENCY_MISMATCH');
    if (refusals.length) throw transitionRefused(refusals);
  }

  private async applyTermOutcome(
    tx: Tx,
    sub: SubscriptionRow,
    termId: string,
    dto: SaasLifecycleReconcileDto,
    actor: LifecycleActor,
    now: Date,
  ): Promise<void> {
    const term = await tx.subscription_terms.findFirstOrThrow({
      where: { id: termId, tenant_id: sub.tenant_id, subscription_id: sub.id },
    });
    const reactivating = sub.status === 'reactivation_pending';
    const serviceContinues =
      reactivating ||
      (sub.status === 'active' && sub.cancel_at_period_end !== true);
    let termStatus = term.status;
    if (dto.outcome === 'failed') termStatus = 'collection_failed';
    if (termActivatesOnReconcile(dto.outcome, dto.evidence_ref ?? null)) {
      termStatus = serviceContinues ? 'active' : 'cancelled';
    }
    if (termStatus !== term.status) {
      // Status only: the term's dates, plan/price version and amount are immutable.
      await tx.subscription_terms.updateMany({
        where: { id: term.id, tenant_id: sub.tenant_id, status: term.status },
        data: { status: termStatus },
      });
    }
    if (termStatus !== 'active') return;
    // PBR-4: an older term settled late never moves the paid-until date back.
    const forward =
      !sub.current_period_end || term.ends_at > sub.current_period_end;
    const toVersion = await advanceSubscription(
      tx,
      sub,
      sub.version,
      {
        ...(forward
          ? {
              current_period_start: term.starts_at,
              current_period_end: term.ends_at,
            }
          : {}),
        ...(reactivating ? { status: 'active' } : {}),
      },
      now,
    );
    await recordTransition(tx, this.audit, sub, actor, {
      transition: 'renewed',
      fromStatus: sub.status,
      toStatus: reactivating ? 'active' : sub.status,
      fromVersion: sub.version,
      toVersion,
      evidenceRef: dto.evidence_ref ?? null,
    });
  }
}
