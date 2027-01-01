import { randomUUID } from 'crypto';
import { cancellationReview } from './owner-cancellation-review.helper';
import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TenancyLifecycleCancelServiceDto } from './dto/tenant-cancellation.dto';
import {
  lifecycleRequestDigest,
  replayOrRefuse,
} from './tenancy-lifecycle-intent.helper';
import { lockTenantRow } from './tenant-restriction.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import {
  TENANT_BILLING_STOP,
  assertSubscriptionCancellable,
  billingStopState,
  readCancellation,
  recordCancellationFact,
  scheduleFromPolicy,
  type BillingStopOutcome,
  type TenantBillingStopPort,
  type TenantCancellationRow,
} from './tenant-cancellation.helper';

/**
 * BP-TENANT-CANCEL-001 (feature 36 FR-018): cancellation of commercial service
 * is NOT deletion. It records notice, appeal, effective time, retained paths
 * and reactivation eligibility from the approved policy row, then asks the
 * billing-stop adapter to stop charging. It never deletes, never flips
 * tenants.status/is_active (which would revoke the retained export and
 * recovery paths at authentication) and never clears recovery or audit rows.
 * A failed or unconfigured stop keeps an explicit `pending` state that a
 * replay of the same intent retries. CANCEL is list C (disabled): the grant
 * source stays deny-by-default.
 */
@Injectable()
export class TenantCancellationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(TENANT_BILLING_STOP)
    private readonly billing: TenantBillingStopPort,
  ) {}

  review(tenantId: string) {
    return this.prisma.$transaction((tx) => cancellationReview(tx, tenantId));
  }

  async cancel(
    tenantId: string,
    actorUserId: string,
    dto: TenancyLifecycleCancelServiceDto,
    /** The live grant and step-up, read after the lock (FR-018c AC3). */
    recheck: (tx: Prisma.TransactionClient) => Promise<void>,
    now = new Date(),
  ): Promise<TenantCancellationRow> {
    const digest = lifecycleRequestDigest('TENANT_CANCEL', {
      tenant_id: tenantId,
      subscription_id: dto.subscription_id,
      policy_version: dto.policy_version,
      requested_effective_at: dto.requested_effective_at,
      reason: dto.reason,
    });
    const row = await this.prisma.$transaction(async (tx) => {
      const planned = await beforeWrite(async () => {
        await lockTenantRow(tx, tenantId);
        await recheck(tx);
        const held = await tx.tenant_cancellations.findUnique({
          where: {
            tenant_id_intent_id: {
              tenant_id: tenantId,
              intent_id: dto.intent_id,
            },
          },
        });
        // One intent is one person's act (FR-018c AC4).
        const replay = replayOrRefuse(
          held && held.requested_by !== actorUserId
            ? { ...held, request_digest: '' }
            : held,
          digest,
        );
        if (replay) return { replay };

        const paidThrough = await assertSubscriptionCancellable(
          tx,
          tenantId,
          dto.subscription_id,
        );
        const open = await tx.tenant_cancellations.findFirst({
          where: { tenant_id: tenantId, state: 'scheduled' },
          select: { id: true, state: true },
        });
        if (open) {
          throw new DomainException(
            ErrorCode.TENANT_CANCELLATION_CONFLICT,
            'A cancellation is already scheduled for this tenant',
            { cancellation_id: open.id, state: open.state },
          );
        }
        const requested = new Date(dto.requested_effective_at);
        const schedule = await scheduleFromPolicy(
          tx,
          tenantId,
          dto.policy_version,
          requested.getTime() < now.getTime() ? now : requested,
          now,
          paidThrough,
        );
        return { replay: null, schedule };
      });
      if (planned.replay) return planned.replay;
      const schedule = planned.schedule;
      const created = await tx.tenant_cancellations.create({
        data: {
          tenant_id: tenantId,
          subscription_id: dto.subscription_id,
          policy_id: schedule.policyId,
          policy_version: schedule.policyVersion,
          state: 'scheduled',
          requested_at: now,
          notice_ends_at: schedule.noticeEndsAt,
          appeal_ends_at: schedule.appealEndsAt,
          effective_at: schedule.effectiveAt,
          reactivation_eligible_until: schedule.reactivationEligibleUntil,
          retained_paths: schedule.retainedPaths,
          billing_stop_state: 'pending',
          billing_stop_effect_id: randomUUID(),
          billing_stop_attempts: 0,
          reason: dto.reason,
          requested_by: actorUserId,
          intent_id: dto.intent_id,
          request_digest: digest,
          version: 1,
        },
      });
      await recordCancellationFact(tx, {
        tenantId,
        cancellationId: created.id,
        actorUserId,
        fact: 'requested',
        detail: {
          policy_version: schedule.policyVersion,
          effective_at: schedule.effectiveAt.toISOString(),
        },
      });
      return created;
    });
    // Only an explicit pending stop is (re)attempted; stopped and indeterminate
    // are terminal here (indeterminate goes to reconciliation, never a re-send).
    if (row.billing_stop_state !== 'pending') return row;
    return this.attemptBillingStop(row, actorUserId);
  }

  private async attemptBillingStop(
    row: TenantCancellationRow,
    actorUserId: string,
  ): Promise<TenantCancellationRow> {
    let result: BillingStopOutcome | 'threw';
    try {
      result = await this.billing.stop({
        tenantId: row.tenant_id,
        subscriptionId: row.subscription_id,
        effectId: row.billing_stop_effect_id,
        effectiveAt: row.effective_at,
      });
    } catch {
      result = 'threw';
    }
    const next = billingStopState(result);
    return this.prisma.$transaction(async (tx) => {
      const won = await tx.tenant_cancellations.updateMany({
        where: {
          id: row.id,
          tenant_id: row.tenant_id,
          billing_stop_state: 'pending',
          version: row.version,
        },
        data: {
          billing_stop_state: next.state,
          billing_stop_ref: next.ref,
          billing_stop_attempts: { increment: 1 },
          version: { increment: 1 },
        },
      });
      if (won.count === 1) {
        await recordCancellationFact(tx, {
          tenantId: row.tenant_id,
          cancellationId: row.id,
          actorUserId,
          fact: `billing_stop_${next.state}` as const,
          detail: { attempt: row.billing_stop_attempts + 1 },
        });
      }
      return readCancellation(tx, row.tenant_id, row.id);
    });
  }
}
