import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { CommercialOfferRow } from './commercial-offer-terms.helper';
import { publishedPlanId } from './published-plan.helper';

/** What the activation answer reports about the row SubscriptionGuard reads. */
export interface ActivatedSubscriptionView {
  id: string;
  status: string;
  current_period_end: Date | null;
}

const VIEW_SELECT = { id: true, status: true, current_period_end: true };

interface ActivatedSubscription {
  view: ActivatedSubscriptionView;
  fromStatus: string | null;
  tenantFromStatus: string | null;
  tenantLifecycle: { fromStatus: string; toStatus: string };
}

/**
 * OWNER_DECISIONS_2026-10-07.md:2541 (J-G1): activation creates the
 * tenant_subscription row "with the end date". No owner decision or feature
 * spec says where that date is stored, so the CTO's delegated rule
 * (2026-11-28) is deny by default: the offer must carry an explicit
 * `entitlement_ends_at` term that is still in the future, or the offer is not
 * activatable. It is never derived from valid_to, a client input or a default.
 */
export function activationEntitlementEnd(
  offer: CommercialOfferRow,
  now: Date,
): { ok: true; endsAt: Date } | { ok: false; reason: string } {
  const endsAt = offer.entitlement_ends_at;
  if (endsAt === null) return { ok: false, reason: 'no_entitlement_term' };
  if (endsAt.getTime() <= now.getTime()) {
    return { ok: false, reason: 'entitlement_ended' };
  }
  return { ok: true, endsAt };
}

/** The same rule, refusing as OFFER_UNAVAILABLE with the closed reason only. */
export function requireEntitlementEnd(
  offer: CommercialOfferRow,
  now: Date,
): Date {
  const verdict = activationEntitlementEnd(offer, now);
  if (!verdict.ok) {
    throw new DomainException(
      ErrorCode.OFFER_UNAVAILABLE,
      'No approved offer is available as terms for this tenant',
      { reason: verdict.reason },
    );
  }
  return verdict.endsAt;
}

/**
 * Create or set the tenant's one tenant_subscription row (tenant_id is
 * unique) as active until the entitlement end, in the caller's transaction,
 * after the tenant row lock. Only pending tenants advance to active; all other
 * lifecycle states and restrictions stay intact. Returns both prior statuses
 * for the same transactional activation audit fact.
 * PROVISIONAL (J135): the plan is written here too, the published plan the
 * accepted offer names. An offer naming none is refused and nothing changes.
 */
export async function setTenantSubscriptionFromTerms(
  tx: Prisma.TransactionClient,
  tenantId: string,
  endsAt: Date,
  now: Date,
  planCode: string,
): Promise<ActivatedSubscription> {
  // Before any write: an offer naming no published plan activates nothing.
  const planId = await publishedPlanId(tx, planCode);
  if (!planId) {
    throw new DomainException(
      ErrorCode.OFFER_UNAVAILABLE,
      'No approved offer is available as terms for this tenant',
      { reason: 'no_published_plan' },
    );
  }
  const tenant = await tx.tenants.findUniqueOrThrow({
    where: { id: tenantId },
    select: { status: true, subscription_status: true },
  });
  const prior = await tx.tenant_subscription.findUnique({
    where: { tenant_id: tenantId },
    select: { status: true },
  });
  const period = {
    plan_id: planId,
    status: 'active',
    current_period_start: now,
    current_period_end: endsAt,
    cancel_at_period_end: false,
    updated_at: now,
  };
  const view = prior
    ? await tx.tenant_subscription.update({
        where: { tenant_id: tenantId },
        data: {
          ...period,
          trial_ends_at: null,
          cancelled_at: null,
          version: { increment: 1 },
        },
        select: VIEW_SELECT,
      })
    : await tx.tenant_subscription.create({
        data: { tenant_id: tenantId, ...period },
        select: VIEW_SELECT,
      });
  await tx.tenants.update({
    where: { id: tenantId },
    data: {
      subscription_status: 'active',
      ...(tenant.status === 'pending' ? { status: 'active' } : {}),
    },
  });
  return {
    view,
    fromStatus: prior?.status ?? null,
    tenantFromStatus: tenant.subscription_status,
    tenantLifecycle: {
      fromStatus: tenant.status,
      toStatus: tenant.status === 'pending' ? 'active' : tenant.status,
    },
  };
}

/**
 * A replay returns the first terms row with a read-only view of the
 * subscription: it writes nothing (no terms, subscription or audit write).
 */
export async function replayWithSubscription<T extends object>(
  tx: Prisma.TransactionClient,
  tenantId: string,
  replay: T,
): Promise<T & { subscription: ActivatedSubscriptionView | null }> {
  const subscription = await tx.tenant_subscription.findUnique({
    where: { tenant_id: tenantId },
    select: VIEW_SELECT,
  });
  return { ...replay, subscription };
}

/**
 * FR-007 late conclusive callback: the pending terms become active, so the
 * subscription is created or set from the same offer's entitlement term.
 */
export async function activatePendingSubscription(
  tx: Prisma.TransactionClient,
  tenantId: string,
  terms: { offer_id: string },
  now: Date,
): Promise<ActivatedSubscription> {
  const offer = await tx.commercial_offers.findUnique({
    where: { id: terms.offer_id, eligible_tenant_id: tenantId },
  });
  if (!offer) {
    throw new DomainException(
      ErrorCode.OFFER_UNAVAILABLE,
      'No approved offer is available as terms for this tenant',
      { reason: 'missing' },
    );
  }
  const endsAt = requireEntitlementEnd(offer, now);
  return setTenantSubscriptionFromTerms(
    tx,
    tenantId,
    endsAt,
    now,
    offer.plan_code,
  );
}

/** Audit payload: identifiers and dates only, never a client input. */
export function subscriptionFact(
  sub: ActivatedSubscription | null,
): Prisma.InputJsonValue | null {
  if (!sub) return null;
  return {
    subscription_id: sub.view.id,
    from_status: sub.fromStatus,
    to_status: sub.view.status,
    current_period_end: sub.view.current_period_end?.toISOString() ?? null,
    tenant_status: {
      from_status: sub.tenantLifecycle.fromStatus,
      to_status: sub.tenantLifecycle.toStatus,
    },
    tenant_subscription_status: {
      from_status: sub.tenantFromStatus,
      to_status: 'active',
    },
  };
}
