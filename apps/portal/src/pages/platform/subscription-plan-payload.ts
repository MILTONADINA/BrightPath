/**
 * Body builder for POST /platform/subscription-plans (UpsertSubscriptionPlanDto).
 *
 * `monthly_price` / `yearly_price` are `@IsExactMoney` string properties — a
 * JSON number is a 400 (INV-MONEY-002). The dialog fields are already strings,
 * so the fix is to stop coercing them through `Number()` and to validate the
 * typed text instead.
 *
 * Extracted from SubscriptionPlans.tsx to keep that page under the 300-line
 * portal cap.
 */

import { toExactMoneyString } from "@/lib/exact-money";

export interface PlanForm {
  id?: string;
  name: string;
  tier: string;
  monthly_price: string;
  annual_price: string;
}

export interface SubscriptionPlanUpsertBody {
  id?: string;
  name: string;
  tier: string;
  monthly_price: string;
  yearly_price: string;
}

export const EMPTY_PLAN: PlanForm = {
  name: "",
  tier: "",
  monthly_price: "",
  annual_price: "",
};

/** A blank price field means "not charged", as it did before this contract. */
function priceOrZero(raw: string, field: string): string {
  return raw.trim() === "" ? "0.00" : toExactMoneyString(raw, field);
}

/**
 * Throws (into the mutation's onError toast) rather than sending an amount the
 * server would reject or, worse, a rounded one it would accept as a different
 * price.
 */
export function buildSubscriptionPlanUpsertBody(
  form: PlanForm,
): SubscriptionPlanUpsertBody {
  return {
    ...(form.id ? { id: form.id } : {}),
    name: form.name.trim(),
    tier: form.tier.trim() || "basic",
    monthly_price: priceOrZero(form.monthly_price, "Monthly price"),
    yearly_price: priceOrZero(form.annual_price, "Annual price"),
  };
}
