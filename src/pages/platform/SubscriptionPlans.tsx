/**
 * Subscription Plans Management Page
 * For platform admins/vendors to manage plan catalog
 */

import { useState } from "react";
import Box from "@mui/material/Box";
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
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useToast } from "@/hooks/useToast";
import {
  fetchPlanCatalog,
  fetchPlanFeatures,
  deletePlanCatalogItem,
  type PlanCatalogItem,
  type PlanFeatureItem,
} from "@/lib/api/platform";

export default function SubscriptionPlans() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: plans, isLoading } = useQuery({
    queryKey: ["plan-catalog"],
    queryFn: () => fetchPlanCatalog(),
  });

  const { data: planFeatures } = useQuery({
    queryKey: ["plan-features"],
    queryFn: () => fetchPlanFeatures(),
  });

  const deletePlan = useMutation({
    mutationFn: (planId: string) => deletePlanCatalogItem(planId),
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
    return planFeatures?.filter((f: PlanFeatureItem) => f.plan_id === planId) || [];
  };

  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', py: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Subscription Plans</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage pricing tiers and plan features
          </Box>
        </Box>
        <Button>
          <AddIcon sx={{ height: 16, width: 16, mr: 1.0 }} />
          Create Plan
        </Button>
      </Box>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }}>
        {plans?.map((plan: PlanCatalogItem) => {
          const features = getPlanFeatures(plan.id);
          const enabledFeatures = features.filter((f: PlanFeatureItem) => f.is_enabled);

          return (
            <Card key={plan.id} className={!plan.is_active ? "opacity-60" : ""}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <Box>
                    <CardTitle>{plan.display_name}</CardTitle>
                    <CardDescription>{plan.tier_name}</CardDescription>
                  </Box>
                  {!plan.is_active && <Badge variant="secondary">Inactive</Badge>}
                </Box>
              </CardHeader>
              <CardContent className="space-y-4">
                {plan.description && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{plan.description}</Box>
                )}

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <AttachMoneyIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>Monthly</Box>
                    </Box>
                    <Box component="span" sx={{ fontWeight: 600 }}>
                      ${Number(plan.monthly_price).toFixed(2)}
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CalendarTodayIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>Annual</Box>
                    </Box>
                    <Box component="span" sx={{ fontWeight: 600 }}>
                      ${Number(plan.annual_price).toFixed(2)}
                    </Box>
                  </Box>
                  {plan.trial_days > 0 && (
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PeopleIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
                        <Box component="span" sx={{ fontSize: '0.875rem' }}>Trial</Box>
                      </Box>
                      <Box component="span" sx={{ fontWeight: 600 }}>{plan.trial_days} days</Box>
                    </Box>
                  )}
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Features ({enabledFeatures.length})</Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    {enabledFeatures.slice(0, 5).map((feature: PlanFeatureItem) => (
                      <Box key={feature.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                        <Box component="span" sx={{ color: 'text.secondary' }}>{feature.feature_key}</Box>
                        {feature.limit_value && (
                          <Badge variant="outline" className="text-xs">
                            {feature.limit_value}
                          </Badge>
                        )}
                      </Box>
                    ))}
                    {enabledFeatures.length > 5 && (
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        +{enabledFeatures.length - 5} more
                      </Box>
                    )}
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', gap: 1, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                  <Button variant="outline" size="sm" sx={{ flex: 1 }}>
                    <EditIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deletePlan.mutate(plan.id)}
                  >
                    <DeleteIcon sx={{ height: 12, width: 12 }} />
                  </Button>
                </Box>
              </CardContent>
            </Card>
          );
        })}
      </Box>

      {plans?.length === 0 && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <AttachMoneyIcon sx={{ height: 48, width: 48, color: "text.secondary" }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No plans yet</Box>
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
              Create your first subscription plan to start offering services
            </Box>
            <Button>
              <AddIcon sx={{ height: 16, width: 16, mr: 1.0 }} />
              Create Plan
            </Button>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
