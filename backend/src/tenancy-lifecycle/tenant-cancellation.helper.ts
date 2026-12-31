import { Injectable } from '@nestjs/common';
import { Prisma, tenant_cancellations } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TENANT_CANCELLABLE_STATUSES } from '../entitlements/subscription-cancel.helper';
import { writeLifecycleAudit } from './tenancy-lifecycle-intent.helper';
import {
  isRetainedPath,
  type LifecycleRetainedPath,
} from './lifecycle-boundary.helper';

export type TenantCancellationRow = tenant_cancellations;

/**
 * Billing and provider stop for a cancelled service (BP-TENANT-CANCEL-001).
 * Called with the cancellation's server effect_id so a retried stop is one
 * effect at the provider. No live provider: the default adapter reports
 * `not_configured` and the cancellation keeps an explicit `pending` stop.
 */
export const TENANT_BILLING_STOP = Symbol('TENANT_BILLING_STOP');

export type BillingStopOutcome =
  | { outcome: 'stopped'; ref: string }
  | { outcome: 'indeterminate'; ref: string | null }
  | { outcome: 'not_configured' };

export interface TenantBillingStopPort {
  stop(input: {
    tenantId: string;
    subscriptionId: string;
    effectId: string;
    effectiveAt: Date;
  }): Promise<BillingStopOutcome>;
}

@Injectable()
export class UnconfiguredTenantBillingStop implements TenantBillingStopPort {
  stop(): Promise<BillingStopOutcome> {
    return Promise.resolve({ outcome: 'not_configured' });
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

export interface CancellationSchedule {
  policyId: string;
  policyVersion: number;
  noticeEndsAt: Date;
  appealEndsAt: Date;
  effectiveAt: Date;
  reactivationEligibleUntil: Date;
  retainedPaths: LifecycleRetainedPath[];
}

/**
 * Read the tenant's approved, currently valid cancellation policy row of the
 * reviewed version (O-36-1: periods are counsel's, set in the agreement; no
 * period is defaulted in code). Absent, unapproved, expired or naming a class
 * outside the closed retained allowlist: refuse.
 *
 * INV-AUTHZ-565 / J136: the end is never before the requested time, the notice,
 * the appeal or the paid period (`paidThrough`), and export is always retained.
 */
export async function scheduleFromPolicy(
  tx: Prisma.TransactionClient,
  tenantId: string,
  policyVersion: number,
  requestedEffectiveAt: Date,
  now: Date,
  paidThrough: Date | null = null,
): Promise<CancellationSchedule> {
  const inForce = {
    tenant_id: tenantId,
    state: 'approved',
    valid_from: { lte: now },
    OR: [{ valid_to: null }, { valid_to: { gt: now } }],
  };
  const policy = await tx.tenant_cancellation_policies.findFirst({
    where: { ...inForce, version: policyVersion },
  });
  // INV-AUTHZ-565: a later version in force supersedes the one named.
  const later = await tx.tenant_cancellation_policies.findFirst({
    where: { ...inForce, version: { gt: policyVersion } },
    select: { id: true },
  });
  const retained = policy?.retained_paths ?? [];
  if (!policy || later || !retained.every(isRetainedPath)) {
    throw new DomainException(
      ErrorCode.TENANT_CANCELLATION_POLICY_UNAVAILABLE,
      'No approved cancellation policy is available for this tenant',
      { policy_version: policyVersion },
    );
  }
  const noticeEndsAt = new Date(
    now.getTime() + policy.notice_period_days * DAY_MS,
  );
  const appealEndsAt = new Date(
    now.getTime() + policy.appeal_period_days * DAY_MS,
  );
  const effectiveAt = new Date(
    Math.max(
      requestedEffectiveAt.getTime(),
      noticeEndsAt.getTime(),
      appealEndsAt.getTime(),
      paidThrough?.getTime() ?? 0,
    ),
  );
  return {
    policyId: policy.id,
    policyVersion: policy.version,
    noticeEndsAt,
    appealEndsAt,
    effectiveAt,
    reactivationEligibleUntil: new Date(
      effectiveAt.getTime() + policy.reactivation_window_days * DAY_MS,
    ),
    retainedPaths: retained.includes('export')
      ? retained
      : [...retained, 'export'],
  };
}

/**
 * Cancellation is allowed only FROM the statuses a tenant owns, the SAME
 * allowlist the tenant-initiated routes use (imported, never re-declared, so
 * the policy cannot drift). suspended/expired/cancelled are platform- or
 * cron-owned outcomes and are refused, never laundered into another status.
 * Returns the end of the paid period, if one is recorded.
 */
export async function assertSubscriptionCancellable(
  tx: Prisma.TransactionClient,
  tenantId: string,
  subscriptionId: string,
): Promise<Date | null> {
  const sub = await tx.tenant_subscription.findFirst({
    where: { id: subscriptionId, tenant_id: tenantId },
    select: { status: true, current_period_end: true },
  });
  if (!sub) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Subscription not found',
    );
  }
  if (
    !(TENANT_CANCELLABLE_STATUSES as readonly string[]).includes(sub.status)
  ) {
    throw new DomainException(
      ErrorCode.TENANT_CANCELLATION_STATUS_REFUSED,
      'This subscription cannot be cancelled from its current status',
      { status: sub.status },
    );
  }
  return sub.current_period_end ?? null;
}

export async function readCancellation(
  tx: Prisma.TransactionClient,
  tenantId: string,
  cancellationId: string,
): Promise<TenantCancellationRow> {
  const row = await tx.tenant_cancellations.findFirst({
    where: { id: cancellationId, tenant_id: tenantId },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Cancellation not found',
    );
  }
  return row;
}

/** Append-only cancellation fact plus the audit row, in the caller's transaction. */
export async function recordCancellationFact(
  tx: Prisma.TransactionClient,
  f: {
    tenantId: string;
    cancellationId: string;
    actorUserId: string | null;
    fact:
      | 'requested'
      | 'billing_stop_stopped'
      | 'billing_stop_indeterminate'
      | 'billing_stop_pending';
    detail: Prisma.InputJsonValue;
  },
): Promise<void> {
  await tx.tenant_cancellation_events.create({
    data: {
      tenant_id: f.tenantId,
      cancellation_id: f.cancellationId,
      fact: f.fact,
      actor_id: f.actorUserId,
      detail: f.detail,
    },
  });
  await writeLifecycleAudit(tx, {
    tenantId: f.tenantId,
    actorUserId: f.actorUserId,
    action:
      f.fact === 'requested' ? 'TENANT_CANCEL' : 'TENANT_CANCEL_BILLING_STOP',
    resourceType: 'tenant_cancellation',
    resourceId: f.cancellationId,
    changes: { fact: f.fact },
  });
}

/** Map an adapter outcome to the recorded stop state (`pending` stays explicit). */
export function billingStopState(result: BillingStopOutcome | 'threw'): {
  state: 'pending' | 'stopped' | 'indeterminate';
  ref: string | null;
} {
  if (result === 'threw' || result.outcome === 'not_configured') {
    return { state: 'pending', ref: null };
  }
  return { state: result.outcome, ref: result.ref };
}
