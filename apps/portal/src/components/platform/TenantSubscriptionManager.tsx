import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/useToast";
import { formatDistanceToNow } from "date-fns";
import { Box } from "@mui/material";
import {
  fetchSubscriptionPlans,
  fetchTenantSubscription,
  upsertTenantSubscription,
  SubscriptionPlan,
  TenantSubscription,
} from "@/lib/api/platform";
import { PLAN_CATALOG_CURRENCY } from "@/lib/platform-billing";
import { formatMoneyWithCurrencySymbol } from "@/lib/currency-code-display";
import { formatExactMoneyMinorUnits, normalizeExactMoney } from "@/lib/exact-money";

interface TenantSubscriptionManagerProps {
  tenantId: string;
  tenantName: string;
  onClose?: () => void;
}

// plan_catalog (the tenant-subscription embed) exposes integer `monthly_price_cents`,
// not a dollar `price`. Prefer cents when present; fall back to a plain price otherwise.
type PlanPricing = {
  price?: string;
  // justified: canonical plan_catalog stores this as an integer minor-unit count, not Decimal major-unit money.
  monthly_price_cents?: number | null; // justified: integer minor-unit catalog field, converted to an exact major-unit string before use.
};
const planPrice = (plan?: PlanPricing | null): string | null =>
  plan?.monthly_price_cents != null && Number.isSafeInteger(plan.monthly_price_cents)
    ? formatExactMoneyMinorUnits(BigInt(plan.monthly_price_cents))
    : typeof plan?.price === 'string'
      ? normalizeExactMoney(plan.price)
      : null;

export function TenantSubscriptionManager({ tenantId }: TenantSubscriptionManagerProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");

  // Fetch subscription via backend API
  const { data: subscription, isLoading: isLoadingSub } = useQuery<TenantSubscription | null>({
    queryKey: ["tenant-subscription", tenantId],
    queryFn: () => fetchTenantSubscription(tenantId),
  });

  // Fetch subscription plans via backend API
  const { data: plans } = useQuery<SubscriptionPlan[]>({
    queryKey: ["subscription-plans"],
    queryFn: fetchSubscriptionPlans,
  });

  // Update subscription mutation via backend API
  const updateSubscription = useMutation({
    mutationFn: async (planId: string) => {
      return upsertTenantSubscription(tenantId, {
        plan_id: planId,
        status: "active",
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["tenant-subscription", tenantId] });
      await queryClient.invalidateQueries({ queryKey: ["platform-tenants"] });
      toast({
        title: "Subscription updated",
        description: "The subscription plan has been updated successfully",
      });
      setSelectedPlanId("");
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update subscription",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  if (isLoadingSub) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  const currentPlan = subscription?.plan_catalog;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Current Subscription</Label>
        {subscription && currentPlan ? (
          <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <Box component="p" sx={{ fontWeight: 500, fontSize: '1.125rem' }}>{currentPlan.name}</Box>
              </div>
              <Badge variant={subscription.status === "active" ? "default" : "secondary"}>
                {subscription.status}
              </Badge>
            </Box>
            <Separator />
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, fontSize: '0.875rem' }}>
              <div>
                <Box component="p" sx={{ color: 'text.secondary' }}>Price</Box>
                <Box component="p" sx={{ fontWeight: 500 }}>
                  {formatMoneyWithCurrencySymbol(planPrice(currentPlan), PLAN_CATALOG_CURRENCY)}/mo
                </Box>
              </div>
              {subscription.current_period_end && (
                <div>
                  <Box component="p" sx={{ color: 'text.secondary' }}>Renews</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {formatDistanceToNow(new Date(subscription.current_period_end), { addSuffix: true })}
                  </Box>
                </div>
              )}
            </Box>
          </Box>
        ) : (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
            No active subscription
          </Box>
        )}
      </Box>

      <Separator />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Change Subscription Plan</Label>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
            <SelectTrigger>
              <SelectValue placeholder="Select a plan" />
            </SelectTrigger>
            <SelectContent>
              {plans?.map((plan) => (
                <SelectItem key={plan.id} value={plan.id}>
                  {plan.name} - {formatMoneyWithCurrencySymbol(planPrice(plan), PLAN_CATALOG_CURRENCY)}/mo
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            onClick={() => selectedPlanId && updateSubscription.mutate(selectedPlanId)}
            disabled={!selectedPlanId || updateSubscription.isPending}
            sx={{ width: '100%' }}
          >
            {updateSubscription.isPending && <CircularProgress size={16} sx={{ mr: 1 }} />}
            Update Subscription
          </Button>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Available Plans</Label>
        <Box sx={{ display: 'grid', gap: 1 }}>
          {plans?.map((plan) => (
            <Box
              key={plan.id}
              sx={{
                p: 1.5, border: '1px solid', borderRadius: 2,
                ...(currentPlan?.id === plan.id ? { bgcolor: 'rgba(0,0,0,0.04)' } : {}),
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>{plan.name}</Box>
                  {currentPlan?.id === plan.id && (
                    <Box sx={{ display: 'flex', alignItems: 'center', fontSize: '0.75rem', color: 'text.secondary' }}>
                      <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5, color: 'success.main' }} />
                      Current plan
                    </Box>
                  )}
                </div>
                <Box sx={{ textAlign: 'right' }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {formatMoneyWithCurrencySymbol(planPrice(plan), PLAN_CATALOG_CURRENCY)}/mo
                  </Box>
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
