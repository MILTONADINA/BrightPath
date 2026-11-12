/**
 * Build the UPDATE `data` for a platform reactivation of an EXISTING
 * subscription.
 *
 * Moving a tenant to a live paid ('active') status must carry a FUTURE
 * current_period_end so the period reflects the new term. (The legacy cron's
 * clock-only expiredActive sweep is retired under feature 93 FR-009; it no
 * longer flips active rows to past_due.) Since FR-013/FR-014 a row in a
 * cancelled/suspended/past_due/expired state cannot reach this builder with an
 * active target: platform-subscription-transition.guard-helper.ts refuses it
 * and points to the recorded reactivation route. Only reset the period when
 * the current one is actually expired (or absent) so a mid-cycle plan change on a still-valid
 * period is never shortened. Trials are driven by trial_ends_at, not the
 * period, so they receive no period reset here.
 */
export function buildReactivationUpdateData(
  planId: string,
  status: string,
  trialEndsAt: Date | null,
  now: Date,
  periodEnd: Date,
  existingPeriodEnd: Date | null | undefined,
): Record<string, unknown> {
  const periodExpired = !existingPeriodEnd || existingPeriodEnd < now;
  const resetPeriod = status === 'active' && periodExpired;
  return {
    plan_id: planId,
    status,
    trial_ends_at: trialEndsAt,
    updated_at: now,
    ...(resetPeriod
      ? { current_period_start: now, current_period_end: periodEnd }
      : {}),
  };
}
