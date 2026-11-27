import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 93 (FR-013, FR-014, US-93.7) - the legacy platform subscription
 * upsert may not reactivate.
 *
 * Moving a cancelled, suspended, past-due or expired subscription back to a
 * service-granting status must re-evaluate eligibility (itemized blockers) and
 * append a new term plus reactivation history. That happens only through
 * POST /platform/subscriptions/:id/reactivation (SaasReactivationService); a
 * past-due row leaves past-due only through the recorded settlement path
 * POST /platform/subscriptions/:id/past-due/clear. The upsert writes the row
 * in place and would bypass both, so it is refused here. Plan changes on rows
 * that are already active (or have no restricted status) remain allowed.
 */

export const RESTRICTED_SUBSCRIPTION_STATUSES: readonly string[] = [
  'cancelled',
  'canceled',
  'suspended',
  'past_due',
  'expired',
];

export const SERVICE_GRANTING_STATUSES: readonly string[] = [
  'active',
  'trial',
  'trialing',
];

export const REACTIVATION_ROUTE =
  'POST /platform/subscriptions/:id/reactivation';
export const PAST_DUE_CLEAR_ROUTE =
  'POST /platform/subscriptions/:id/past-due/clear';

/**
 * Throws SUBSCRIPTION.REACTIVATION_BLOCKED when `existingStatus` is restricted
 * and `targetStatus` grants service. No-op otherwise (including no existing
 * row, which is a create, not a reactivation).
 */
export function assertNoUpsertReactivation(
  existingStatus: string | null | undefined,
  targetStatus: string,
): void {
  if (!existingStatus) return;
  const from = existingStatus.toLowerCase();
  const to = targetStatus.toLowerCase();
  if (!RESTRICTED_SUBSCRIPTION_STATUSES.includes(from)) return;
  if (!SERVICE_GRANTING_STATUSES.includes(to)) return;
  const use = from === 'past_due' ? PAST_DUE_CLEAR_ROUTE : REACTIVATION_ROUTE;
  throw new DomainException(
    ErrorCode.SUBSCRIPTION_REACTIVATION_BLOCKED,
    `A ${from} subscription cannot be moved to ${to} here. Use ${use}.`,
    {
      blockers: ['REACTIVATION_ROUTE_REQUIRED'],
      from_status: from,
      to_status: to,
      use,
    },
  );
}
