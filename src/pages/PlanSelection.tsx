/**
 * Plan Selection Page
 * Choose and upgrade subscription plans
 */

import { useState } from "react";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CheckIcon from "@mui/icons-material/Check";
import CircularProgress from "@mui/material/CircularProgress";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { useTenantPlan } from "@/hooks/usePlanGating";
import { usePlanDefinitions, useUpgradePlan } from "@/hooks/usePlanSelection";
import { formatCurrency } from "@/lib/utils";

type BillingCycle = "monthly" | "yearly";

export default function PlanSelection() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { data: currentPlan } = useTenantPlan();
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");

  // Use hooks instead of inline Supabase calls
  const { data: plans, isLoading } = usePlanDefinitions();
  const upgradeMutation = useUpgradePlan(currentPlan?.id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const currency = profile?.tenant_id ? "KES" : "USD";

  return (
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-7xl">
      <div className="text-center mb-10 sm:mb-8">
        <h1 className="text-5xl sm:text-3xl font-bold mb-4 sm:mb-2">Choose Your Plan</h1>
        <p className="text-xl sm:text-base text-muted-foreground mb-8 sm:mb-6">
          Select the plan that best fits your school's needs
        </p>

        {/* Billing Toggle */}
        <div className="inline-flex items-center gap-3 sm:gap-2 p-2 sm:p-1 bg-muted rounded-lg">
          <Button
            variant={billingCycle === "monthly" ? "default" : "ghost"}
            size="sm"
            onClick={() => setBillingCycle("monthly")}
            className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-lg sm:text-sm"
          >
            Monthly
          </Button>
          <Button
            variant={billingCycle === "yearly" ? "default" : "ghost"}
            size="sm"
            onClick={() => setBillingCycle("yearly")}
            className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-lg sm:text-sm"
          >
            Yearly
            <Badge variant="secondary" className="ml-3 sm:ml-2">
              Save 17%
            </Badge>
          </Button>
        </div>
      </div>

      <div className="grid gap-8 sm:gap-6 md:grid-cols-2 lg:grid-cols-4">
        {plans?.map((plan) => {
          const price =
            billingCycle === "monthly" ? plan.monthly_price : plan.yearly_price / 12;
          const isCurrent = currentPlan?.plan_tier === plan.tier;
          const isRecommended = plan.tier === "standard";

          return (
            <Card
              key={plan.id}
              className={`relative ${isRecommended ? "border-primary shadow-lg" : ""}`}
            >
              {isRecommended && (
                <div className="absolute -top-4 sm:-top-3 left-1/2 -translate-x-1/2">
                  <Badge className="px-4 sm:px-3 py-2 sm:py-1 text-base sm:text-sm">
                    <AutoAwesomeIcon className="mr-2 sm:mr-1 h-5 w-5 sm:h-3 sm:w-3" />
                    Recommended
                  </Badge>
                </div>
              )}

              <CardHeader className="text-center">
                <CardTitle className="text-2xl sm:text-lg">{plan.name}</CardTitle>
                <CardDescription className="text-base sm:text-xs mt-2 sm:mt-1">{plan.description}</CardDescription>
                <div className="mt-6 sm:mt-4">
                  <div className="text-5xl sm:text-3xl font-bold">
                    {plan.tier === "free" ? "Free" : formatCurrency(price, currency)}
                  </div>
                  {plan.tier !== "free" && (
                    <div className="text-base sm:text-xs text-muted-foreground mt-2 sm:mt-1">
                      per month{billingCycle === "yearly" && ", billed annually"}
                    </div>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-6 sm:space-y-4">
                {/* Features */}
                <div className="space-y-3 sm:space-y-2 min-h-[240px] sm:min-h-[200px]">
                  {(plan.plan_entitlements || [])
                    .filter((e) => e.is_enabled)
                    .slice(0, 6)
                    .map((entitlement) => (
                      <div key={entitlement.id} className="flex items-start gap-3 sm:gap-2 text-base sm:text-sm">
                        <CheckIcon className="h-6 w-6 sm:h-4 sm:w-4 text-primary mt-1 sm:mt-0.5 shrink-0" />
                        <span className="text-muted-foreground">
                          {entitlement.feature_key.replace(/_/g, " ")}
                          {entitlement.limit_value && ` (up to ${entitlement.limit_value})`}
                        </span>
                      </div>
                    ))}
                </div>

                <Button
                  className="w-full touch-manipulation min-h-[56px] sm:min-h-[44px] text-lg sm:text-base"
                  variant={isCurrent ? "outline" : "default"}
                  disabled={isCurrent || upgradeMutation.isPending}
                  onClick={() => upgradeMutation.mutate({ planTier: plan.tier, billingCycle })}
                >
                  {upgradeMutation.isPending && (
                    <CircularProgress className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4 animate-spin" />
                  )}
                  {isCurrent ? "Current Plan" : plan.tier === "free" ? "Start Free" : "Upgrade"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-16 sm:mt-12 text-center">
        <p className="text-lg sm:text-sm text-muted-foreground mb-6 sm:mb-4">
          Need a custom plan or managing multiple schools?
        </p>
        <Button variant="outline" onClick={() => navigate("/contact")} className="touch-manipulation min-h-[56px] sm:min-h-[44px] text-lg sm:text-base">
          Contact Sales
        </Button>
      </div>
    </div>
  );
}
