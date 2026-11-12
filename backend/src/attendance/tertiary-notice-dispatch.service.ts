import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { NoticeDenial } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import { withTertiarySchema, type TertiaryActor } from './tertiary-attendance-decisions.helper';
import { loadApprovedRule, parseNoticePolicy } from './tertiary-policy-rules.helper';
import { revalidatePendingDeliveriesDetailed, type AdmittedDelivery } from './tertiary-notice-delivery.helper';
import { NOTICE_DISPATCH_ADAPTERS, type NoticeDispatchAdapter } from './tertiary-notice-dispatch.adapter';

/** One school leaf of one tenant: every dispatch query carries both. */
export type TertiaryDispatchScope = Pick<TertiaryActor, 'tenantId' | 'organizationId'>;

export interface TertiaryDispatchBatchResult {
  claimed: number;
  delivered: number;
  denied: number;
  denials: Partial<Record<NoticeDenial, number>>;
}

/** Bounded claim per scope (max 100) and scopes per cron run. */
export const TERTIARY_DISPATCH_BATCH = 100;
export const TERTIARY_DISPATCH_SCOPES = 20;

type Tx = Prisma.TransactionClient;
type NoticeRow = {
  id: string; state: string; policy_rule_id: string;
  wording_key: string; locale: string; carries_sensitive_percentage: boolean;
};

/**
 * FR-003 / US-86.2: the only path from a queued advisory notice to a provider.
 * Inside ONE transaction per scope it claims a bounded batch of PENDING
 * deliveries, denies those of a notice that is no longer ISSUED, re-checks the
 * rest against the CURRENT notice policy version, relationship and preference,
 * and hands only still-admitted deliveries to the adapter registered for their
 * channel. No adapter means no send: the delivery is DENIED. It writes only
 * delivery rows and one audit row, never eligibility or any academic state.
 */
@Injectable()
export class TertiaryNoticeDispatchService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(NOTICE_DISPATCH_ADAPTERS) private readonly adapters: NoticeDispatchAdapter[],
  ) {}

  /** Scheduled entry: one bounded batch for each scope holding PENDING rows. */
  dispatchDue(now = new Date()) {
    return withTertiarySchema(async () => {
      // Control-plane enumeration: selects scope keys only; every later query
      // is predicated on the server-derived tenant_id AND organization_id.
      const scopes = await this.prisma.attendance_notice_deliveries.findMany({
        where: { state: 'PENDING' },
        distinct: ['tenant_id', 'organization_id'],
        select: { tenant_id: true, organization_id: true },
        orderBy: [{ tenant_id: 'asc' }, { organization_id: 'asc' }],
        take: TERTIARY_DISPATCH_SCOPES,
      });
      const totals = { scopes: scopes.length, claimed: 0, delivered: 0, denied: 0 };
      for (const s of scopes) {
        const r = await this.dispatchScope({ tenantId: s.tenant_id, organizationId: s.organization_id }, now);
        totals.claimed += r.claimed;
        totals.delivered += r.delivered;
        totals.denied += r.denied;
      }
      return totals;
    });
  }

  dispatchScope(scope: TertiaryDispatchScope, now = new Date()): Promise<TertiaryDispatchBatchResult> {
    const where = { tenant_id: scope.tenantId, organization_id: scope.organizationId };
    return this.prisma.$transaction(async (tx) => {
      const result: TertiaryDispatchBatchResult = { claimed: 0, delivered: 0, denied: 0, denials: {} };
      const claimed = await tx.attendance_notice_deliveries.findMany({
        where: { ...where, state: 'PENDING' },
        select: { id: true, notice_id: true },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        take: TERTIARY_DISPATCH_BATCH,
      });
      if (claimed.length === 0) return result;
      result.claimed = claimed.length;
      const noticeIds = [...new Set(claimed.map((d) => d.notice_id))];
      const notices: NoticeRow[] = await tx.attendance_notices.findMany({
        where: { ...where, id: { in: noticeIds } },
        select: {
          id: true, state: true, policy_rule_id: true,
          wording_key: true, locale: true, carries_sensitive_percentage: true,
        },
        take: TERTIARY_DISPATCH_BATCH,
      });
      for (const noticeId of noticeIds) {
        const notice = notices.find((n) => n.id === noticeId);
        if (!notice || notice.state !== 'ISSUED') {
          const r = await tx.attendance_notice_deliveries.updateMany({
            where: { ...where, notice_id: noticeId, state: 'PENDING' },
            data: { state: 'DENIED', denial_code: 'notice_withdrawn', attempted_at: now },
          });
          this.count(result, 'notice_withdrawn', r.count);
          continue;
        }
        await this.dispatchNotice(tx, scope, notice, now, result);
      }
      await tx.audit_logs.create({
        data: {
          tenant_id: scope.tenantId,
          school_id: scope.organizationId,
          user_id: null,
          action: 'tertiary.notice.dispatch',
          resource_type: 'attendance_notice_delivery_batch',
          changes: {
            claimed: result.claimed,
            delivered: result.delivered,
            denied: result.denied,
            denials: result.denials,
          },
          status: 'success',
        },
      });
      return result;
    });
  }

  private async dispatchNotice(
    tx: Tx, scope: TertiaryDispatchScope, notice: NoticeRow, now: Date, result: TertiaryDispatchBatchResult,
  ): Promise<void> {
    const where = { tenant_id: scope.tenantId, organization_id: scope.organizationId };
    const policy = parseNoticePolicy(await loadApprovedRule(tx, scope, 'NOTICE', notice.policy_rule_id, now));
    const facts = {
      id: notice.id,
      wordingKey: notice.wording_key,
      locale: notice.locale,
      carriesSensitivePercentage: notice.carries_sensitive_percentage,
    };
    const checked = await revalidatePendingDeliveriesDetailed(tx, scope, facts, policy, now);
    result.denied += checked.denied;
    for (const delivery of checked.admitted) {
      const outcome = await this.send(scope, facts, delivery);
      const r = await tx.attendance_notice_deliveries.updateMany({
        where: { ...where, id: delivery.id, state: 'PENDING' },
        data: outcome === 'DELIVERED'
          ? { state: 'DELIVERED', denial_code: null, attempted_at: now }
          : { state: 'DENIED', denial_code: outcome, attempted_at: now },
      });
      if (outcome === 'DELIVERED') result.delivered += r.count;
      else this.count(result, outcome, r.count);
    }
  }

  private async send(
    scope: TertiaryDispatchScope,
    notice: { id: string; wordingKey: string; locale: string },
    delivery: AdmittedDelivery,
  ): Promise<'DELIVERED' | NoticeDenial> {
    const adapter = this.adapters.find((a) => a.channel === delivery.channel);
    if (!adapter) return 'channel_adapter_missing';
    const sent = await adapter.send({
      deliveryId: delivery.id,
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      noticeId: notice.id,
      audience: delivery.audience,
      channel: delivery.channel,
      recipientRef: delivery.recipient_ref,
      wordingKey: notice.wordingKey,
      locale: notice.locale,
    });
    return sent.accepted ? 'DELIVERED' : 'provider_rejected';
  }

  private count(result: TertiaryDispatchBatchResult, code: NoticeDenial, n: number): void {
    result.denied += n;
    result.denials[code] = (result.denials[code] ?? 0) + n;
  }
}
