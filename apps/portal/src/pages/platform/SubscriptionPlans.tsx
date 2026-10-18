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
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { useToast } from "@/hooks/useToast";
import { backendApi } from "@/lib/api/backendApi";
import {
  fetchPlanCatalog,
  fetchPlanFeatures,
  deletePlanCatalogItem,
  type PlanCatalogItem,
  type PlanFeatureItem,
} from "@/lib/api/platform";
import {
  EMPTY_PLAN,
  buildSubscriptionPlanUpsertBody,
  type PlanForm,
} from "./subscription-plan-payload";
import { PLAN_CATALOG_CURRENCY } from '@/lib/platform-billing';
import { formatMoneyWithCurrencySymbol } from '@/lib/currency-code-display';

export default function SubscriptionPlans() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [planForm, setPlanForm] = useState<PlanForm>(EMPTY_PLAN);

  const openCreate = () => {
    setPlanForm(EMPTY_PLAN);
    setDialogOpen(true);
  };

  const openEdit = (plan: PlanCatalogItem) => {
    setPlanForm({
      id: plan.id,
      name: plan.display_name,
      tier: plan.tier_name,
      monthly_price: plan.monthly_price ?? "",
      annual_price: plan.annual_price ?? "",
    });
    setDialogOpen(true);
  };

  // Backend POST /platform/subscription-plans upserts: omit id -> create, send id -> update.
  // Prices leave as exact decimal STRINGS — UpsertSubscriptionPlanDto guards
  // them with @IsExactMoney, which 400s on a JSON number.
  const savePlan = useMutation({
    mutationFn: async (form: PlanForm) => {
      const { data } = await backendApi.post<{ success?: boolean; message?: string }>(
        "/platform/subscription-plans",
        buildSubscriptionPlanUpsertBody(form)
      );
      // The endpoint returns 200 with { success: false } when the plans table is
      // unavailable — surface that as an error instead of a false success.
      if (data && data.success === false) {
        throw new Error(data.message || "Subscription plans are not available");
      }
    },
    onSuccess: (_d, form) => {
      toast({ title: "Success", description: form.id ? "Plan updated" : "Plan created" });
      setDialogOpen(false);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["plan-catalog"] }),
        queryClient.invalidateQueries({ queryKey: ["plan-features"] }),
      ]);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: `Failed to save plan: ${error.message}`, variant: "destructive" });
    },
  });

  const { data: plans, isLoading, error: plansError, refetch: refetchPlans } = useQuery({
    queryKey: ["plan-catalog"],
    queryFn: () => fetchPlanCatalog(),
  });

  const { data: planFeatures, isLoading: featuresLoading, error: featuresError, refetch: refetchFeatures } = useQuery({
    queryKey: ["plan-features"],
    queryFn: () => fetchPlanFeatures(),
  });

  const deletePlan = useMutation({
    mutationFn: (planId: string) => deletePlanCatalogItem(planId),
    onSuccess: () => {
      toast({ title: "Success", description: "Plan deleted successfully" });
      return queryClient.invalidateQueries({ queryKey: ["plan-catalog"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to delete plan: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  if (isLoading || featuresLoading) {
    return <LoadingSpinner size="lg" text="Loading plans..." />;
  }

  // INV-TRUTH-001: plan/feature outages are not an empty catalog or plans
  // with zero enabled features; do not expose create/edit against false state.
  const readError = plansError ?? featuresError;
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchPlans(), refetchFeatures()]); }} />;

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
        <Button onClick={openCreate}>
          <AddIcon sx={{ height: 16, width: 16, mr: 1.0 }} />
          Create Plan
        </Button>
      </Box>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }}>
        {plans?.map((plan: PlanCatalogItem) => {
          const features = getPlanFeatures(plan.id);
          const enabledFeatures = features.filter((f: PlanFeatureItem) => f.is_enabled);

          return (
            <Card key={plan.id} sx={!plan.is_active ? { opacity: 0.6 } : undefined}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <Box>
                    <CardTitle>{plan.display_name}</CardTitle>
                    <CardDescription>{plan.tier_name}</CardDescription>
                  </Box>
                  {!plan.is_active && <Badge variant="secondary">Inactive</Badge>}
                </Box>
              </CardHeader>
              <CardContent sx={{ '& > * + *': { mt: 2 } }}>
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
                      {formatMoneyWithCurrencySymbol(
                        plan.monthly_price,
                        PLAN_CATALOG_CURRENCY,
                      )}
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CalendarTodayIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>Annual</Box>
                    </Box>
                    <Box component="span" sx={{ fontWeight: 600 }}>
                      {formatMoneyWithCurrencySymbol(
                        plan.annual_price,
                        PLAN_CATALOG_CURRENCY,
                      )}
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
                          <Badge variant="outline">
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
                  <Button variant="outline" size="sm" sx={{ flex: 1 }} onClick={() => openEdit(plan)}>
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
            <Button onClick={openCreate}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1.0 }} />
              Create Plan
            </Button>
          </CardContent>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{planForm.id ? "Edit Plan" : "Create Plan"}</DialogTitle>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="plan-name">Display Name</Label>
              <Input id="plan-name" value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} placeholder="e.g. Professional" />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="plan-tier">Tier</Label>
              <Input id="plan-tier" value={planForm.tier} onChange={(e) => setPlanForm({ ...planForm, tier: e.target.value })} placeholder="e.g. pro" />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="plan-monthly">Monthly Price</Label>
              <Input id="plan-monthly" type="number" min={0} value={planForm.monthly_price} onChange={(e) => setPlanForm({ ...planForm, monthly_price: e.target.value })} />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="plan-annual">Annual Price</Label>
              <Input id="plan-annual" type="number" min={0} value={planForm.annual_price} onChange={(e) => setPlanForm({ ...planForm, annual_price: e.target.value })} />
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => savePlan.mutate(planForm)} disabled={savePlan.isPending || !planForm.name.trim()}>
              {planForm.id ? "Save Changes" : "Create Plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
