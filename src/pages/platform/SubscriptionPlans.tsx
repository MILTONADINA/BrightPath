/**
 * Subscription Plans Management Page
 * For platform admins/vendors to manage plan catalog
 */

import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import PeopleIcon from "@mui/icons-material/People";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useToast } from "@/hooks/use-toast";

export default function SubscriptionPlans() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: plans, isLoading } = useQuery({
    queryKey: ["plan-catalog"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_catalog")
        .select("id, tier_name, display_name, description, monthly_price, annual_price, trial_days, is_active, sort_order, metadata, created_at, updated_at")
        .order("sort_order", { ascending: true });

      if (error) throw error;
      return data || [];
    },
  });

  const { data: planFeatures } = useQuery({
    queryKey: ["plan-features"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_features")
        .select("id, plan_id, feature_key, is_enabled, limit_value, metadata, created_at, updated_at");

      if (error) throw error;
      return data || [];
    },
  });

  const deletePlan = useMutation({
    mutationFn: async (planId: string) => {
      const { error } = await supabase
        .from("plan_catalog")
        .delete()
        .eq("id", planId);

      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Plan deleted successfully" });
      queryClient.invalidateQueries({ queryKey: ["plan-catalog"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to delete plan: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return <LoadingSpinner size="lg" text="Loading plans..." />;
  }

  const getPlanFeatures = (planId: string) => {
    return planFeatures?.filter((f: unknown) => f.plan_id === planId) || [];
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Subscription Plans</h1>
          <p className="text-muted-foreground">
            Manage pricing tiers and plan features
          </p>
        </div>
        <Button>
          <AddIcon className="h-4 w-4 mr-2" />
          Create Plan
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {plans?.map((plan: unknown) => {
          const features = getPlanFeatures(plan.id);
          const enabledFeatures = features.filter((f: unknown) => f.is_enabled);

          return (
            <Card key={plan.id} className={!plan.is_active ? "opacity-60" : ""}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{plan.display_name}</CardTitle>
                    <CardDescription>{plan.tier_name}</CardDescription>
                  </div>
                  {!plan.is_active && <Badge variant="secondary">Inactive</Badge>}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {plan.description && (
                  <p className="text-sm text-muted-foreground">{plan.description}</p>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AttachMoneyIcon className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">Monthly</span>
                    </div>
                    <span className="font-semibold">
                      ${Number(plan.monthly_price).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarTodayIcon className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">Annual</span>
                    </div>
                    <span className="font-semibold">
                      ${Number(plan.annual_price).toFixed(2)}
                    </span>
                  </div>
                  {plan.trial_days > 0 && (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <PeopleIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">Trial</span>
                      </div>
                      <span className="font-semibold">{plan.trial_days} days</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium">Features ({enabledFeatures.length})</p>
                  <div className="space-y-1">
                    {enabledFeatures.slice(0, 5).map((feature: unknown) => (
                      <div key={feature.id} className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">{feature.feature_key}</span>
                        {feature.limit_value && (
                          <Badge variant="outline" className="text-xs">
                            {feature.limit_value}
                          </Badge>
                        )}
                      </div>
                    ))}
                    {enabledFeatures.length > 5 && (
                      <p className="text-xs text-muted-foreground">
                        +{enabledFeatures.length - 5} more
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 pt-4 border-t">
                  <Button variant="outline" size="sm" className="flex-1">
                    <EditIcon className="h-3 w-3 mr-1" />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deletePlan.mutate(plan.id)}
                  >
                    <DeleteIcon className="h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {plans?.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <AttachMoneyIcon className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No plans yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first subscription plan to start offering services
            </p>
            <Button>
              <AddIcon className="h-4 w-4 mr-2" />
              Create Plan
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
