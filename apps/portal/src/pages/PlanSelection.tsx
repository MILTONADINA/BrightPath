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
import Box from "@mui/material/Box";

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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }

  const currency = profile?.tenant_id ? "KES" : "USD";

  return (
    <Box sx={{ px: { sm: 2 }, py: { sm: 4 } ,  maxWidth: '80rem', mx: 'auto', px: 3, py: 5 }}>
      <Box sx={{ mb: { sm: 4 } ,  textAlign: 'center', mb: 5 }}>
        <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700, mb: { sm: 1 } }}>Choose Your Plan</Box>
        <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mb: { sm: 3 } }}>
          Select the plan that best fits your school's needs
        </Box>

        {/* Billing Toggle */}
        <Box sx={{ gap: { sm: 1 }, p: { sm: 0.5 } ,  display: 'inline-flex', alignItems: 'center', gap: 1.5, p: 1, bgcolor: 'action.hover', borderRadius: '8px' }}>
          <Button
            variant={billingCycle === "monthly" ? "default" : "ghost"}
            size="sm"
            onClick={() => setBillingCycle("monthly")}
            sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' } }}
          >
            Monthly
          </Button>
          <Button
            variant={billingCycle === "yearly" ? "default" : "ghost"}
            size="sm"
            onClick={() => setBillingCycle("yearly")}
            sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' } }}
          >
            Yearly
            <Badge variant="secondary" sx={{ ml: { sm: 1 } }}>
              Save 17%
            </Badge>
          </Button>
        </Box>
      </Box>

      <Box sx={{ gap: { sm: 3 }, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 4 }}>
        {plans?.map((plan) => {
          const price =
            billingCycle === "monthly" ? plan.monthly_price : plan.yearly_price / 12;
          const isCurrent = currentPlan?.plan_tier === plan.tier;
          const isRecommended = plan.tier === "standard";

          return (
            <Card
              key={plan.id}
              sx={{ position: 'relative', ...(isRecommended ? { border: '1px solid', borderColor: 'primary.main', boxShadow: 3 } : {}) }}
            >
              {isRecommended && (
                <Box sx={{ position: 'absolute', top: -2, left: '50%', transform: 'translateX(-50%)' }}>
                  <Badge sx={{ px: { sm: 1.5 }, py: { sm: 0.5 }, fontSize: { sm: '0.875rem' } }}>
                    <AutoAwesomeIcon sx={{ mr: { sm: 0.5 }, height: { sm: 12 }, width: { sm: 12 } }} />
                    Recommended
                  </Badge>
                </Box>
              )}

              <CardHeader sx={{ textAlign: 'center' }}>
                <CardTitle sx={{ fontSize: { sm: '1.125rem' } }}>{plan.name}</CardTitle>
                <CardDescription sx={{ fontSize: { sm: '0.75rem' }, mt: { sm: 0.5 } }}>{plan.description}</CardDescription>
                <Box sx={{ mt: { sm: 2 } ,  mt: 3 }}>
                  <Box sx={{ fontSize: { sm: '1.875rem' } ,  fontSize: '3rem', fontWeight: 700 }}>
                    {plan.tier === "free" ? "Free" : formatCurrency(price, currency)}
                  </Box>
                  {plan.tier !== "free" && (
                    <Box sx={{ fontSize: { sm: '0.75rem' }, mt: { sm: 0.5 } ,  fontSize: '1rem', color: 'text.secondary', mt: 1 }}>
                      per month{billingCycle === "yearly" && ", billed annually"}
                    </Box>
                  )}
                </Box>
              </CardHeader>

              <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
                {/* Features */}
                <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 }, minHeight: { sm: '200px' } ,  display: 'flex', flexDirection: 'column', gap: 1.5, minHeight: '240px' }}>
                  {(plan.plan_entitlements || [])
                    .filter((e) => e.is_enabled)
                    .slice(0, 6)
                    .map((entitlement) => (
                      <Box key={entitlement.id} sx={{ gap: { sm: 1 }, fontSize: { sm: '0.875rem' } ,  display: 'flex', alignItems: 'flex-start', gap: 1.5, fontSize: '1rem' }}>
                        <CheckIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'primary.main', mt: { sm: 0.25 }, flexShrink: 0 }} />
                        <Box component="span" sx={{ color: 'text.secondary' }}>
                          {entitlement.feature_key.replace(/_/g, " ")}
                          {entitlement.limit_value && ` (up to ${entitlement.limit_value})`}
                        </Box>
                      </Box>
                    ))}
                </Box>

                <Button
                  sx={{ width: '100%', minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}
                  variant={isCurrent ? "outline" : "default"}
                  disabled={isCurrent || upgradeMutation.isPending}
                  onClick={() => upgradeMutation.mutate({ planTier: plan.tier, billingCycle })}
                >
                  {upgradeMutation.isPending && (
                    <CircularProgress sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 }, animation: 'spin 1s linear infinite' }} />
                  )}
                  {isCurrent ? "Current Plan" : plan.tier === "free" ? "Start Free" : "Upgrade"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </Box>

      <Box sx={{ mt: { sm: 6 } ,  mt: 8, textAlign: 'center' }}>
        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>
          Need a custom plan or managing multiple schools?
        </Box>
        <Button variant="outline" onClick={() => navigate("/contact")} sx={{ minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}>
          Contact Sales
        </Button>
      </Box>
    </Box>
  );
}
