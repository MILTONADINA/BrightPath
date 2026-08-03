import type { PlanCatalog } from "@/lib/entitlements/planService";

export function resolveFreeStarterPlan(plans: PlanCatalog[]): PlanCatalog {
  const matches = plans.filter((plan) => {
    const names = [plan.name, plan.display_name].map((name) =>
      name.trim().toLowerCase(),
    );
    return (
      plan.is_active === true &&
      plan.monthly_price_cents === 0 &&
      names.includes("starter")
    );
  });

  if (matches.length !== 1) {
    throw new Error(
      "BrightPath could not identify one active zero-cost Starter plan. Please choose a plan or contact support.",
    );
  }
  return matches[0];
}
