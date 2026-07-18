/**
 * Build the UPDATE `data` for a platform reactivation of an EXISTING
 * subscription.
 *
 * Reactivating a tenant to a live paid ('active') status must carry a FUTURE
 * current_period_end; otherwise the subscription-lifecycle cron's expiredActive
 * sweep (status=active AND current_period_end < now) flips it straight back to
 * past_due on the next hourly run. Only reset the period when the current one is
 * actually expired (or absent) so a mid-cycle plan change on a still-valid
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
