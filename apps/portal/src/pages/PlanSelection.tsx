/**
 * Plan Selection Page
 *
 * Feature 36 FR-006 / US-36.2 (BP-BLUEPRINT-0468-R03-AC-001): selecting a plan
 * in the UI grants no entitlement. POST /organization/plan/{upgrade,downgrade}
 * refuses every tenant-initiated move with OFFER_UNAVAILABLE, so this page
 * shows the catalogue for information only and the unavailable state instead
 * of offering a change. Terms change only through an approved offer.
 */

import { useState } from "react";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CheckIcon from "@mui/icons-material/Check";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { useTenantPlan } from "@/hooks/usePlanGating";
import { usePlanDefinitions } from "@/hooks/usePlanSelection";
import { formatMoneyWithCurrencySymbol } from "@/lib/currency-code-display";
import { divideExactMoneyByInteger } from "@/lib/exact-money";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";

type BillingCycle = "monthly" | "yearly";

/** Spec 36 empty state for the absence of an approved offer. */
export const NO_APPROVED_OFFER_MESSAGE = "No approved offer is available for this tenant.";

export default function PlanSelection() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { data: currentPlan, isLoading: currentPlanLoading, error: currentPlanError, refetch: refetchCurrentPlan } = useTenantPlan();
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");

  // Use hooks instead of inline Supabase calls
  const { data: plans, isLoading: plansLoading, error: plansError, refetch: refetchPlans } = usePlanDefinitions();

  if (currentPlanLoading || plansLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  const error = currentPlanError || plansError;
  // INV-TRUTH-001: failed current-plan or plan-definition reads must not expose a false upgrade choice.
  if (error) return <ErrorState error={error} retry={() => { void Promise.all([refetchCurrentPlan(), refetchPlans()]); }} />;

  const currency = profile?.tenant_id ? "KES" : "USD";

  return (
    <Box sx={{ px: { xs: 3, sm: 2 }, py: { xs: 5, sm: 4 }, maxWidth: '80rem', mx: 'auto' }}>
      <Box sx={{ textAlign: 'center', mb: { xs: 5, sm: 4 } }}>
        <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700, mb: { sm: 1 } }}>Choose Your Plan</Box>
        <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mb: { sm: 3 } }}>
          Compare the plans BrightPath offers
        </Box>
        <Alert severity="info" role="status" sx={{ mb: 3, textAlign: 'left', maxWidth: '40rem', mx: 'auto' }}>
          {NO_APPROVED_OFFER_MESSAGE} Plan changes are arranged with BrightPath; contact us to discuss terms.
        </Alert>

        {/* Billing Toggle */}
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, p: { xs: 1, sm: 0.5 }, bgcolor: 'action.hover', borderRadius: '8px' }}>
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

      <Box sx={{ display: 'grid', gap: { xs: 4, sm: 3 }, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>
        {plans?.map((plan) => {
          const price =
            billingCycle === "monthly"
              ? plan.monthly_price
              : divideExactMoneyByInteger(plan.yearly_price, 12) ?? "0.00";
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
                <Box sx={{ mt: { xs: 3, sm: 2 } }}>
                  <Box sx={{ fontSize: { xs: '3rem', sm: '1.875rem' }, fontWeight: 700 }}>
                    {plan.tier === "free"
                      ? "Free"
                      : formatMoneyWithCurrencySymbol(price, currency)}
                  </Box>
                  {plan.tier !== "free" && (
                    <Box sx={{ fontSize: { xs: '1rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
                      per month{billingCycle === "yearly" && ", billed annually"}
                    </Box>
                  )}
                </Box>
              </CardHeader>

              <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
                {/* Features */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 }, minHeight: { xs: '240px', sm: '200px' } }}>
                  {(plan.plan_entitlements || [])
                    .filter((e) => e.is_enabled)
                    .slice(0, 6)
                    .map((entitlement) => (
                      <Box key={entitlement.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: { xs: 1.5, sm: 1 }, fontSize: { xs: '1rem', sm: '0.875rem' } }}>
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
                  variant="outline"
                  disabled
                  aria-label={isCurrent ? "Current plan" : `${plan.name}: ${NO_APPROVED_OFFER_MESSAGE}`}
                >
                  {isCurrent ? "Current Plan" : "Unavailable"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </Box>

      <Box sx={{ mt: { xs: 8, sm: 6 }, textAlign: 'center' }}>
        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>
          Need a custom plan or managing multiple schools?
        </Box>
        <Button variant="outline" onClick={() => { void navigate("/contact"); /* void: router navigation does not reject unhandled */ }} sx={{ minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}>
          Contact Sales
        </Button>
      </Box>

    </Box>
  );
}
