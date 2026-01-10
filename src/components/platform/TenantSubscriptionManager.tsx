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
import {
  fetchSubscriptionPlans,
  fetchTenantSubscription,
  upsertTenantSubscription,
  SubscriptionPlan,
  TenantSubscription,
} from "@/lib/api/platform";

interface TenantSubscriptionManagerProps {
  tenantId: string;
  tenantName: string;
  onClose?: () => void;
}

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
        <CircularProgress className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const currentPlan = subscription?.plan_catalog;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label className="text-base font-semibold">Current Subscription</Label>
        {subscription && currentPlan ? (
          <div className="p-4 border rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-lg">{currentPlan.name}</p>
              </div>
              <Badge variant={subscription.status === "active" ? "default" : "secondary"}>
                {subscription.status}
              </Badge>
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Price</p>
                <p className="font-medium">
                  ${currentPlan.price}/mo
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

      <Separator />

      <div className="space-y-3">
        <Label className="text-base font-semibold">Change Subscription Plan</Label>
        <div className="space-y-3">
          <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
            <SelectTrigger>
              <SelectValue placeholder="Select a plan" />
            </SelectTrigger>
            <SelectContent>
              {plans?.map((plan) => (
                <SelectItem key={plan.id} value={plan.id}>
                  {plan.name} - ${plan.price}/mo
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            onClick={() => selectedPlanId && updateSubscription.mutate(selectedPlanId)}
            disabled={!selectedPlanId || updateSubscription.isPending}
            className="w-full"
          >
            {updateSubscription.isPending && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
            Update Subscription
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-base font-semibold">Available Plans</Label>
        <div className="grid gap-2">
          {plans?.map((plan) => (
            <div
              key={plan.id}
              className={`p-3 border rounded-lg ${
                currentPlan?.id === plan.id ? 'bg-muted' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{plan.name}</p>
                  {currentPlan?.id === plan.id && (
                    <div className="flex items-center text-xs text-muted-foreground">
                      <CheckCircleIcon className="h-3 w-3 mr-1 text-green-600" />
                      Current plan
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-medium">${plan.price}/mo</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
