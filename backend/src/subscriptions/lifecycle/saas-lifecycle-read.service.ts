import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  MINIMUM_RIGHTS_OPERATIONS,
  RESTRICTED_STATUSES,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';
import {
  ACTIVE_RELEASE_PROFILE,
  admitOperation,
} from '../release/release-operation-catalogue';
import {
  saasLifecycleCollectionIntentRow,
  saasLifecycleCursor,
  saasLifecycleIntentsKeyset,
  saasLifecyclePageSize,
  saasLifecycleRenewalsDueWhere,
  saasLifecycleRenewalDueRow,
  saasLifecycleStandingCancellation,
  saasLifecycleStandingNotices,
  type SaasLifecycleCollectionIntentsQueryDto,
  type SaasLifecycleRenewalsDueQueryDto,
} from './dto/saas-lifecycle-read.dto';
import {
  dbNow,
  loadEffectivePolicy,
  type Tx,
} from './saas-lifecycle-store.helper';
import { termView } from './saas-lifecycle-view.helper';

/** Tenant-facing operations the standing view may advertise (FR-002). */
const TENANT_OPERATIONS = ['saas.subscription.cancel'] as const;
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
type Scope = { tenant_id: string; subscription_id: string };

/**
 * Feature 93 reads (US-93.4/5, FR-007/010/012); nothing here writes. Standing
 * is predicated on the caller's tenant; operator queues are control-plane
 * reads whose child queries carry the page's tenant ids. Keyset pages <= 100;
 * money is an exact decimal string per row, never summed.
 */
@Injectable()
export class SaasLifecycleReadService {
  constructor(private readonly prisma: PrismaService) {}

  /** GET /subscription/standing - `subscription: null` when there is none. */
  standing(tenantId: string) {
    return this.prisma.$transaction(async (tx) => {
      const sub = await tx.tenant_subscription.findFirst({
        where: { tenant_id: tenantId },
        include: { tenants: { select: { timezone: true } } },
      });
      if (!sub) return { subscription: null };
      const scope: Scope = {
        tenant_id: sub.tenant_id,
        subscription_id: sub.id,
      };
      const now = await dbNow(tx);
      const policy = await loadEffectivePolicy(tx, sub.tenant_id, now);
      const term = await tx.subscription_terms.findFirst({
        where: { ...scope, status: 'active', starts_at: { lte: now } },
        orderBy: { term_no: 'desc' },
      });
      const payment = await this.paymentOf(tx, scope);
      const disputed = await tx.collection_intents.count({
        where: { ...scope, disputed: true },
      });
      const restricted =
        RESTRICTED_STATUSES.includes(sub.status) || disputed > 0;
      const since = restricted
        ? await tx.subscription_transitions.findFirst({
            where: { ...scope, to_status: sub.status },
            orderBy: { to_version: 'desc' },
            select: { recorded_at: true },
          })
        : null;
      const cancellation =
        sub.cancel_at_period_end === true || sub.status === 'cancelled'
          ? await tx.subscription_cancellations.findFirst({
              where: scope,
              orderBy: { created_at: 'desc' },
            })
          : null;
      return {
        subscription: {
          id: sub.id,
          status: sub.status,
          version: sub.version,
          timezone: sub.tenants.timezone,
          current_period_start: iso(sub.current_period_start),
          current_period_end: iso(sub.current_period_end),
          current_term: term ? termView(term) : null,
          policy_version: policy ? String(policy.policy_version) : null,
          notices: saasLifecycleStandingNotices({
            restricted,
            restrictedSince: since?.recorded_at ?? null,
            retainedOperations: [
              ...MINIMUM_RIGHTS_OPERATIONS,
              ...(policy?.minimum_rights ?? []),
            ],
            cancellationEffectiveAt: cancellation?.effective_at ?? null,
            paymentIndeterminate: payment?.indeterminate === true,
          }),
          payment,
          cancellation: saasLifecycleStandingCancellation(cancellation),
          admitted_operations: TENANT_OPERATIONS.filter(
            (op) => admitOperation(op, ACTIVE_RELEASE_PROFILE).admitted,
          ),
        },
      };
    });
  }

  /** An open indeterminate intent wins over the latest one. */
  private async paymentOf(tx: Tx, scope: Scope) {
    const latest = (status?: string) =>
      tx.collection_intents.findFirst({
        where: { ...scope, ...(status ? { status } : {}) },
        orderBy: { created_at: 'desc' },
        select: { status: true },
      });
    const intent = (await latest('indeterminate')) ?? (await latest());
    if (!intent) return null;
    // No confirmation schedule is approved yet (open question O-93-R1).
    const indeterminate = intent.status === 'indeterminate';
    return { status: intent.status, indeterminate, next_check_at: null };
  }

  /** GET /platform/subscriptions/renewals-due (control plane, keyset). */
  async renewalsDue(query: SaasLifecycleRenewalsDueQueryDto) {
    const take = saasLifecyclePageSize(query.limit);
    const dueBefore = query.due_before
      ? new Date(query.due_before)
      : await dbNow(this.prisma);
    const rows = await this.prisma.tenant_subscription.findMany({
      where: saasLifecycleRenewalsDueWhere(dueBefore, query.after),
      include: { tenants: { select: { name: true, timezone: true } } },
      orderBy: [{ current_period_end: 'asc' }, { id: 'asc' }],
      take: take + 1,
    });
    const page = rows.slice(0, take);
    const termScope = {
      tenant_id: { in: page.map((r) => r.tenant_id) },
      subscription_id: { in: page.map((r) => r.id) },
    };
    const maxTerm = (where: object) =>
      this.prisma.subscription_terms.groupBy({
        by: ['subscription_id'],
        where: { ...termScope, ...where },
        _max: { term_no: true },
      });
    const [all, active] = await Promise.all([
      maxTerm({}),
      maxTerm({ status: 'active' }),
    ]);
    const maxOf = (g: typeof all, id: string) =>
      g.find((x) => x.subscription_id === id)?._max.term_no ?? null;
    const last = page[page.length - 1];
    return {
      data: page.map((r) =>
        saasLifecycleRenewalDueRow(r, maxOf(active, r.id), maxOf(all, r.id)),
      ),
      next_cursor:
        rows.length > take
          ? saasLifecycleCursor(last.current_period_end, last.id)
          : null,
    };
  }

  /** GET /platform/subscriptions/collection-intents (control plane, keyset). */
  async collectionIntents(query: SaasLifecycleCollectionIntentsQueryDto) {
    const take = saasLifecyclePageSize(query.limit);
    const rows = await this.prisma.collection_intents.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        ...saasLifecycleIntentsKeyset(query.after),
      },
      include: {
        term: { select: { term_no: true } },
        subscription: { select: { tenants: { select: { name: true } } } },
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: take + 1,
    });
    const page = rows.slice(0, take);
    const last = page[page.length - 1];
    return {
      data: page.map(saasLifecycleCollectionIntentRow),
      next_cursor:
        rows.length > take
          ? saasLifecycleCursor(last.created_at, last.id)
          : null,
    };
  }
}
