import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { query } from "@/lib/supabase-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Loader2, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

interface TenantSubscriptionManagerProps {
  tenantId: string;
  tenantName: string;
  onClose?: () => void;
}

export function TenantSubscriptionManager({ tenantId }: TenantSubscriptionManagerProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");

  // Fetch current subscription
  const { data: subscription, isLoading: isLoadingSub } = useQuery({
    queryKey: ["tenant-subscription", tenantId],
    queryFn: async () => {
      const result = await query
        .from("tenant_subscription")
        .select(`
          *,
          subscription_plans(
            id,
            name,
            tier,
            monthly_price,
            annual_price
          )
        `)
        .eq("tenant_id", tenantId)
        .single();

      if (result.error && result.error.code !== 'PGRST116') throw result.error;
      return result.data;
    },
  });

  // Fetch all available plans
  const { data: plans } = useQuery({
    queryKey: ["subscription-plans"],
    queryFn: async () => {
      const result = await query
        .from("subscription_plans")
        .select("id, tier_name, display_name, description, monthly_price, annual_price, trial_days, is_active, sort_order, metadata, created_at, updated_at")
        .order("monthly_price", { ascending: true });

      if (result.error) throw result.error;
      return result.data || [];
    },
  });

  // Fetch active addons
  const { data: addons } = useQuery({
    queryKey: ["tenant-addons", tenantId],
    queryFn: async () => {
      const result = await query
        .from("tenant_addons")
        .select("id, tenant_id, addon_key, is_active, limit_value, price, starts_at, ends_at, metadata, created_at, updated_at")
        .eq("tenant_id", tenantId)
        .eq("is_active", true);

      if (result.error) throw result.error;
      return result.data || [];
    },
  });

  // Update subscription mutation
  const updateSubscription = useMutation({
    mutationFn: async (planId: string) => {
      if (!subscription) {
        // Create new subscription
        const { error } = await query
          .from("tenant_subscription")
          .insert([{
            tenant_id: tenantId,
            plan_id: planId,
            status: "active",
            billing_cycle: "monthly",
            current_period_start: new Date().toISOString(),
            current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          }]);
        if (error) throw error;
      } else {
        // Update existing subscription
        const { error } = await query
          .from("tenant_subscription")
          .update({
            plan_id: planId,
            status: "active",
          })
          .eq("tenant_id", tenantId);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-subscription", tenantId] });
      queryClient.invalidateQueries({ queryKey: ["platform-tenants"] });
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
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const currentPlan = subscription?.subscription_plans;

  return (
    <div className="space-y-6">
      {/* Current Subscription */}
      <div className="space-y-2">
        <Label className="text-base font-semibold">Current Subscription</Label>
        {subscription && currentPlan ? (
          <div className="p-4 border rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-lg">{currentPlan.name}</p>
                <p className="text-sm text-muted-foreground capitalize">{currentPlan.tier} tier</p>
              </div>
              <Badge variant={subscription.status === "active" ? "default" : "secondary"}>
                {subscription.status}
              </Badge>
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Billing Cycle</p>
                <p className="font-medium capitalize">{subscription.billing_cycle}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Price</p>
                <p className="font-medium">
                  ${subscription.billing_cycle === "monthly"
                    ? currentPlan.monthly_price
                    : currentPlan.annual_price}/{subscription.billing_cycle === "monthly" ? "mo" : "yr"}
                </p>
              </div>
              {subscription.current_period_end && (
                <div>
                  <p className="text-muted-foreground">Renews</p>
                  <p className="font-medium">
                    {formatDistanceToNow(new Date(subscription.current_period_end), { addSuffix: true })}
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground p-4 border rounded-lg">
            No active subscription
          </p>
        )}
      </div>

      {/* Active Add-ons */}
      {addons && addons.length > 0 && (
        <div className="space-y-2">
          <Label className="text-base font-semibold">Active Add-ons</Label>
          <div className="space-y-2">
            {addons.map((addon: any) => (
              <div key={addon.id} className="p-3 border rounded-lg flex items-center justify-between">
                <div>
                  <p className="font-medium">{addon.addon_key}</p>
                  {addon.limit_value && (
                    <p className="text-sm text-muted-foreground">Limit: {addon.limit_value}</p>
                  )}
                </div>
                <CheckCircle className="h-4 w-4 text-green-600" />
              </div>
            ))}
          </div>
        </div>
      )}

      <Separator />

      {/* Change Plan */}
      <div className="space-y-3">
        <Label className="text-base font-semibold">Change Subscription Plan</Label>
        <div className="space-y-3">
          <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
            <SelectTrigger>
              <SelectValue placeholder="Select a plan" />
            </SelectTrigger>
            <SelectContent>
              {plans?.map((plan: any) => (
                <SelectItem key={plan.id} value={plan.id}>
                  {plan.name} - ${plan.monthly_price}/mo ({plan.tier})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            onClick={() => selectedPlanId && updateSubscription.mutate(selectedPlanId)}
            disabled={!selectedPlanId || updateSubscription.isPending}
            className="w-full"
          >
            {updateSubscription.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update Subscription
          </Button>
        </div>
      </div>

      {/* Available Plans Preview */}
      <div className="space-y-2">
        <Label className="text-base font-semibold">Available Plans</Label>
        <div className="grid gap-2">
          {plans?.map((plan: any) => (
            <div
              key={plan.id}
              className={`p-3 border rounded-lg ${
                currentPlan?.id === plan.id ? 'bg-muted' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{plan.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">{plan.tier} tier</p>
                </div>
                <div className="text-right">
                  <p className="font-medium">${plan.monthly_price}/mo</p>
                  <p className="text-xs text-muted-foreground">${plan.annual_price}/yr</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
