import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  SCHOOL_STANDING,
  type SchoolStanding,
} from '../school-standing/school-standing.service';
import { PrismaService } from '../prisma/prisma.service';
import type { NoticeDenial } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import {
  NOTICE_DISPATCH_ADAPTERS,
  type NoticeDispatchAdapter,
} from './tertiary-notice-dispatch.adapter';
import {
  countDenial,
  dispatchNotice,
  type NoticeRow,
} from './tertiary-notice-dispatch-send.helper';

/** One school leaf of one tenant: every dispatch query carries both. */
export type TertiaryDispatchScope = Pick<
  TertiaryActor,
  'tenantId' | 'organizationId'
>;

export interface TertiaryDispatchBatchResult {
  claimed: number;
  delivered: number;
  denied: number;
  denials: Partial<Record<NoticeDenial, number>>;
}

/** Bounded claim per scope (max 100) and scopes per cron run. */
export const TERTIARY_DISPATCH_BATCH = 100;
export const TERTIARY_DISPATCH_SCOPES = 20;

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
    @Inject(NOTICE_DISPATCH_ADAPTERS)
    private readonly adapters: NoticeDispatchAdapter[],
    @Optional()
    @Inject(SCHOOL_STANDING)
    private readonly standing?: SchoolStanding,
  ) {}

  /** Scheduled entry: one bounded batch for each scope holding PENDING rows. */
  dispatchDue(now = new Date()) {
    return withTertiarySchema(async () => {
      // Control-plane enumeration: selects scope keys only; every later query
      // is predicated on the server-derived tenant_id AND organization_id.
      // INV-AUTHZ-563: a held school's deliveries stay PENDING.
      const held = (await this.standing?.writeBlockedTenants()) ?? [];
      const scopes = await this.prisma.attendance_notice_deliveries.findMany({
        where: {
          state: 'PENDING',
          ...(held.length ? { tenant_id: { notIn: held } } : {}),
        },
        distinct: ['tenant_id', 'organization_id'],
        select: { tenant_id: true, organization_id: true },
        orderBy: [{ tenant_id: 'asc' }, { organization_id: 'asc' }],
        take: TERTIARY_DISPATCH_SCOPES,
      });
      const totals = {
        scopes: scopes.length,
        claimed: 0,
        delivered: 0,
        denied: 0,
      };
      for (const s of scopes) {
        const r = await this.dispatchScope(
          { tenantId: s.tenant_id, organizationId: s.organization_id },
          now,
        );
        totals.claimed += r.claimed;
        totals.delivered += r.delivered;
        totals.denied += r.denied;
      }
      return totals;
    });
  }

  dispatchScope(
    scope: TertiaryDispatchScope,
    now = new Date(),
  ): Promise<TertiaryDispatchBatchResult> {
    const where = {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    };
    return this.prisma.$transaction(async (tx) => {
      const result: TertiaryDispatchBatchResult = {
        claimed: 0,
        delivered: 0,
        denied: 0,
        denials: {},
      };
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
          id: true,
          state: true,
          policy_rule_id: true,
          wording_key: true,
          locale: true,
          carries_sensitive_percentage: true,
        },
        take: TERTIARY_DISPATCH_BATCH,
      });
      for (const noticeId of noticeIds) {
        const notice = notices.find((n) => n.id === noticeId);
        const claimedIds = claimed
          .filter((delivery) => delivery.notice_id === noticeId)
          .map((delivery) => delivery.id);
        if (!notice || notice.state !== 'ISSUED') {
          const r = await tx.attendance_notice_deliveries.updateMany({
            where: {
              ...where,
              notice_id: noticeId,
              id: { in: claimedIds },
              state: 'PENDING',
            },
            data: {
              state: 'DENIED',
              denial_code: 'notice_withdrawn',
              attempted_at: now,
            },
          });
          countDenial(result, 'notice_withdrawn', r.count);
          continue;
        }
        await dispatchNotice(
          this.adapters,
          tx,
          scope,
          notice,
          now,
          result,
          claimedIds,
        );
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
}
