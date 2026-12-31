import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertSubscriptionCancellable,
  scheduleFromPolicy,
} from './tenant-cancellation.helper';

export async function cancellationReview(
  tx: Prisma.TransactionClient,
  tenantId: string,
) {
  const now = new Date();
  const sub = await tx.tenant_subscription.findUnique({
    where: { tenant_id: tenantId },
    select: { id: true, tenants: { select: { name: true } } },
  });
  if (!sub)
    return {
      tenant_id: tenantId,
      tenant_name: '',
      subscription_id: null,
      policy_version: null,
      earliest_effective_at: null,
      notice_ends_at: null,
      appeal_ends_at: null,
      retained_paths: [],
      scheduled: null,
    };
  // A recorded cancellation is shown (and can be withdrawn) even when the terms
  // it was made under are no longer current.
  const recorded = await tx.tenant_cancellations.findFirst({
    where: { tenant_id: tenantId, state: 'scheduled' },
    select: { id: true, effective_at: true, billing_stop_state: true },
  });
  if (recorded)
    return {
      tenant_id: tenantId,
      tenant_name: sub.tenants.name,
      subscription_id: sub.id,
      policy_version: null,
      earliest_effective_at: null,
      notice_ends_at: null,
      appeal_ends_at: null,
      retained_paths: [],
      scheduled: {
        id: recorded.id,
        effective_at: recorded.effective_at.toISOString(),
        billing_stop_state: recorded.billing_stop_state,
      },
    };
  await assertSubscriptionCancellable(tx, tenantId, sub.id);
  const policies = await tx.tenant_cancellation_policies.findMany({
    where: {
      tenant_id: tenantId,
      state: 'approved',
      valid_from: { lte: now },
      OR: [{ valid_to: null }, { valid_to: { gt: now } }],
    },
    select: { version: true },
    take: 2, // A second current policy makes the review ambiguous.
  });
  if (policies.length !== 1) {
    throw new DomainException(
      ErrorCode.TENANT_CANCELLATION_POLICY_UNAVAILABLE,
      'Exactly one current approved cancellation policy is required',
    );
  }
  const terms = await scheduleFromPolicy(
    tx,
    tenantId,
    policies[0].version,
    now,
    now,
  );
  return {
    tenant_id: tenantId,
    tenant_name: sub.tenants.name,
    subscription_id: sub.id,
    policy_version: terms.policyVersion,
    earliest_effective_at: terms.effectiveAt.toISOString(),
    notice_ends_at: terms.noticeEndsAt.toISOString(),
    appeal_ends_at: terms.appealEndsAt.toISOString(),
    retained_paths: terms.retainedPaths,
    scheduled: null,
  };
}
