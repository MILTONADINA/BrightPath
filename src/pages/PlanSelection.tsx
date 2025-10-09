/**
 * Plan Selection Page
 * Choose and upgrade subscription plans
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Check, Loader2, Sparkles } from "lucide-react";
import { useTenantPlan } from "@/hooks/usePlanGating";
import { formatCurrency } from "@/lib/utils";

type BillingCycle = "monthly" | "yearly";

export default function PlanSelection() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const { data: currentPlan } = useTenantPlan();
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");

  const { data: plans, isLoading } = useQuery({
    queryKey: ["plan-definitions"],
    queryFn: async () => {
      const { data: planData, error: planError } = await supabase
        .from("plan_definitions")
        .select("*")
        .eq("is_group_plan", false)
        .order("monthly_price", { ascending: true });

      if (planError) throw planError;

      // Fetch entitlements separately
      const { data: entitlements, error: entError } = await supabase
        .from("plan_entitlements")
        .select("*");

      if (entError) throw entError;

      // Combine data
      return planData?.map((plan) => ({
        ...plan,
        plan_entitlements: entitlements?.filter((e) => e.plan_tier === plan.tier) || [],
      }));
    },
  });

  const upgradeMutation = useMutation({
    mutationFn: async ({ planTier }: { planTier: string }) => {
      if (!profile?.tenant_id) throw new Error("No tenant found");

      // Deactivate current plan
      if (currentPlan) {
        await supabase
          .from("tenant_plans")
          .update({ status: "inactive" })
          .eq("id", currentPlan.id);
      }

      // Create new plan (type assertion for custom fields)
      const { error } = await supabase.from("tenant_plans").insert({
        tenant_id: profile.tenant_id,
        plan_tier: planTier as any,
        status: "active",
        billing_cycle: billingCycle,
      } as any);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-plan"] });
      queryClient.invalidateQueries({ queryKey: ["entitlements"] });
      toast({ title: "Plan updated successfully" });
      navigate("/");
    },
    onError: (error: any) => {
      toast({
        title: "Failed to update plan",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const currency = profile?.tenant_id ? "KES" : "USD";

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold mb-2">Choose Your Plan</h1>
        <p className="text-muted-foreground mb-6">
          Select the plan that best fits your school's needs
        </p>

        {/* Billing Toggle */}
        <div className="inline-flex items-center gap-2 p-1 bg-muted rounded-lg">
          <Button
            variant={billingCycle === "monthly" ? "default" : "ghost"}
            size="sm"
            onClick={() => setBillingCycle("monthly")}
          >
            Monthly
          </Button>
          <Button
            variant={billingCycle === "yearly" ? "default" : "ghost"}
            size="sm"
            onClick={() => setBillingCycle("yearly")}
          >
            Yearly
            <Badge variant="secondary" className="ml-2">
              Save 17%
            </Badge>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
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
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="px-3">
                    <Sparkles className="mr-1 h-3 w-3" />
                    Recommended
                  </Badge>
                </div>
              )}

              <CardHeader className="text-center">
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <CardDescription className="text-xs">{plan.description}</CardDescription>
                <div className="mt-4">
                  <div className="text-3xl font-bold">
                    {plan.tier === "free" ? "Free" : formatCurrency(price, currency)}
                  </div>
                  {plan.tier !== "free" && (
                    <div className="text-xs text-muted-foreground">
                      per month{billingCycle === "yearly" && ", billed annually"}
                    </div>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Features */}
                <div className="space-y-2 min-h-[200px]">
                  {(plan.plan_entitlements || [])
                    .filter((e: any) => e.is_enabled)
                    .slice(0, 6)
                    .map((entitlement: any) => (
                      <div key={entitlement.id} className="flex items-start gap-2 text-sm">
                        <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                        <span className="text-muted-foreground">
                          {entitlement.feature_key.replace(/_/g, " ")}
                          {entitlement.limit_value && ` (up to ${entitlement.limit_value})`}
                        </span>
                      </div>
                    ))}
                </div>

                <Button
                  className="w-full"
                  variant={isCurrent ? "outline" : "default"}
                  disabled={isCurrent || upgradeMutation.isPending}
                  onClick={() => upgradeMutation.mutate({ planTier: plan.tier })}
                >
                  {upgradeMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {isCurrent ? "Current Plan" : plan.tier === "free" ? "Start Free" : "Upgrade"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-12 text-center">
        <p className="text-sm text-muted-foreground mb-4">
          Need a custom plan or managing multiple schools?
        </p>
        <Button variant="outline" onClick={() => navigate("/contact")}>
          Contact Sales
        </Button>
      </div>
    </div>
  );
}
