import type { Logger } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { feature93Metrics } from '../release/release-operation-metrics.helper';

/**
 * Feature 93 (FR-009, FR-010, US-93.5) - retirement of the legacy clock-only
 * and day-threshold lifecycle transitions.
 *
 * FR-009: elapsed time alone MUST NOT enter past-due. The only past-due entry
 * is the recorded, policy-versioned transition in SaasPastDueService, which
 * needs a signed SubscriptionPolicy version, non-collection evidence, an
 * actor and an intent_id. The hourly cron has none of these and
 * OWNER-SAAS-LIFECYCLE-001 is undecided, so the cron makes NO past-due write.
 * It only counts how many active subscriptions are past their period end, so
 * operators can see the backlog that awaits an approved policy.
 *
 * FR-010: suspension removes service; it needs an approved policy plus
 * evidence through the lifecycle service. The day-count auto-suspend tier is
 * therefore denied by default and makes no status write.
 */

export const LEGACY_CLOCK_PAST_DUE_RETIRED = 'policy_unavailable' as const;

/**
 * Read-only: count ACTIVE subscriptions whose period ended before `now` and
 * report that no past-due transition was made because no approved policy is
 * available. Never writes. Platform-wide count only (no tenant identifiers
 * are logged), so it carries no tenant predicate by design: it is a
 * cross-tenant control-plane metric, not a tenant-scoped read.
 */
export async function reportClockOnlyPastDueRetired(
  prisma: PrismaService,
  logger: Pick<Logger, 'log' | 'warn'>,
  now: Date,
): Promise<number> {
  const overdue = await prisma.tenant_subscription.count({
    where: { status: 'active', current_period_end: { lt: now } },
  });
  if (overdue > 0) {
    feature93Metrics.past_due_policy_unavailable_total += overdue;
    logger.warn(
      `past-due not entered for ${overdue} active subscription(s) past period end: ${LEGACY_CLOCK_PAST_DUE_RETIRED} (FR-009 requires a recorded policy-versioned transition)`,
    );
  }
  return overdue;
}

/**
 * FR-010: the legacy ladder's suspend tier. Denied by default: no status
 * write, no "suspended" notice (nothing was suspended). Logged by tenant id
 * only, never with payload.
 */
export function denyLegacyAutoSuspend(
  logger: Pick<Logger, 'warn'>,
  tenantId: string,
  daysPastDue: number,
): void {
  feature93Metrics.auto_suspend_denied_total += 1;
  logger.warn(
    `auto-suspend denied for tenant ${tenantId} at ${daysPastDue} days: suspension needs an approved policy plus evidence through the lifecycle service (FR-010)`,
  );
}
