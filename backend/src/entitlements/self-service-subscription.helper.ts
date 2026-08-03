const TRIAL_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export function buildSelfServiceSubscriptionData(
  tenantId: string,
  planId: string,
  isFreePlan: boolean,
  now = new Date(),
) {
  const trialEndsAt = isFreePlan
    ? null
    : new Date(now.getTime() + TRIAL_DAYS * DAY_MS);

  return {
    tenant_id: tenantId,
    plan_id: planId,
    status: isFreePlan ? 'active' : 'trial',
    current_period_start: now,
    current_period_end: trialEndsAt,
    trial_ends_at: trialEndsAt,
  };
}
