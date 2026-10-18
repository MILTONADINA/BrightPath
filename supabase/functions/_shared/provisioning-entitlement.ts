import {
  createSupabaseClient,
  resolveCallerTenant,
} from "./supabase-client.ts";

export const MAX_PAST_DUE_GRACE_MS = 14 * 86_400_000;

export interface ProvisioningSubscriptionSnapshot {
  status?: unknown;
  current_period_end?: unknown;
}

export type ProvisioningEntitlementDecision =
  | { allowed: true }
  | { allowed: false; reason: string };

/** Mirrors the canonical Nest SubscriptionGuard without trusting request scope. */
export function provisioningEntitlementDecision(
  subscription: ProvisioningSubscriptionSnapshot | null,
  nowMs = Date.now(),
): ProvisioningEntitlementDecision {
  if (!subscription || typeof subscription.status !== "string") {
    return { allowed: false, reason: "Subscription is not active" };
  }

  const status = subscription.status.trim().toLowerCase();
  if (status === "active" || status === "trial" || status === "trialing") {
    return { allowed: true };
  }

  const periodEnd = typeof subscription.current_period_end === "string"
    ? Date.parse(subscription.current_period_end)
    : Number.NaN;
  if (status === "past_due" && Number.isFinite(periodEnd)) {
    const elapsed = nowMs - periodEnd;
    if (elapsed <= MAX_PAST_DUE_GRACE_MS) return { allowed: true };
  }
  if (
    status === "cancelled" && Number.isFinite(periodEnd) && periodEnd > nowMs
  ) {
    return { allowed: true };
  }

  return { allowed: false, reason: "Subscription is not active" };
}

export type ProvisioningPrincipal =
  | { userId: string; tenantId: string; email?: string }
  | { error: string; status: number };

/**
 * Principal lifecycle plus subscription eligibility for direct account writers.
 * The tenant comes only from resolveCallerTenant's verified profile lookup.
 */
export async function resolveProvisioningPrincipal(
  req: Request,
): Promise<ProvisioningPrincipal> {
  const caller = await resolveCallerTenant(req);
  if ("error" in caller) return caller;

  const service = createSupabaseClient(true);
  let data: ProvisioningSubscriptionSnapshot | null;
  try {
    const result = await service
      .from("tenant_subscription")
      .select("status, current_period_end")
      .eq("tenant_id", caller.tenantId)
      .maybeSingle();
    if (result.error) {
      return { error: "Unable to verify subscription status", status: 503 };
    }
    data = result.data;
  } catch {
    return { error: "Unable to verify subscription status", status: 503 };
  }

  const entitlement = provisioningEntitlementDecision(data);
  if (!entitlement.allowed) {
    return { error: entitlement.reason, status: 402 };
  }
  return caller;
}
