/**
 * Hook for vendor subscription CRUD operations
 * Extracted from VendorSubscriptionManagement page
 */

import { useState } from "react";
import { toast } from "sonner";
import {
  exactMoneyMinorUnits,
  formatExactMoneyMinorUnits,
} from "@/lib/exact-money";
import {
  useSubscriptionPlans,
  useCreateSubscriptionPlan,
  useUpdateSubscriptionPlan,
  useDeleteSubscriptionPlan,
  useSubscriptionAddons,
} from "@/hooks/useSubscriptionManagement";
import type {
  SubscriptionPlanData,
  UpsertSubscriptionPlanInput,
} from "@/lib/api/financial";

const INITIAL_FORM_DATA = {
  name: "",
  description: "",
  tier: "starter",
  base_price: "",
  currency: "KES",
  billing_cycle: "monthly",
  max_institutions: "",
  max_students: "",
  max_staff: "",
  max_storage_gb: "",
  base_countries: "KE,UG,TZ,RW",
  pricing_tiers: "[]",
};

const INITIAL_ADDON_FORM_DATA = {
  name: "",
  description: "",
  addon_type: "capacity",
  base_price: "",
  currency: "KES",
  billing_cycle: "monthly",
  unit: "",
};

export type PlanFormData = typeof INITIAL_FORM_DATA;
export type AddonFormData = typeof INITIAL_ADDON_FORM_DATA;

export function useVendorSubscriptions() {
  const [createPlanOpen, setCreatePlanOpen] = useState(false);
  const [editPlanOpen, setEditPlanOpen] = useState(false);
  const [createAddonOpen, setCreateAddonOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanData | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [planToDelete, setPlanToDelete] = useState<string | null>(null);
  const [formData, setFormData] = useState(INITIAL_FORM_DATA);
  const [addonFormData, setAddonFormData] = useState(INITIAL_ADDON_FORM_DATA);

  const { data: plans, isLoading } = useSubscriptionPlans();
  const { data: addons } = useSubscriptionAddons();
  const createPlan = useCreateSubscriptionPlan();
  const updatePlan = useUpdateSubscriptionPlan();
  const deletePlan = useDeleteSubscriptionPlan();

  const resetForm = () => setFormData(INITIAL_FORM_DATA);
  const resetAddonForm = () => setAddonFormData(INITIAL_ADDON_FORM_DATA);

  /**
   * Body for POST /platform/subscription-plans (UpsertSubscriptionPlanDto).
   *
   * That DTO whitelists ONLY { id?, name, tier, monthly_price, yearly_price },
   * and both prices are @IsExactMoney STRINGS — a JSON number is a 400
   * (INV-MONEY-002). The annual price stays the established "10 monthly
   * instalments" rule, computed in minor units so it cannot drift the way
   * `29.99 * 10` does in float.
   *
   * The description/features/limits this form collects have no whitelisted
   * property on the route; sending them 400s the whole request under
   * forbidNonWhitelisted, so they are not transmitted.
   */
  const buildPlanPayload = (isEdit: boolean): UpsertSubscriptionPlanInput | null => {
    const monthlyMinor = exactMoneyMinorUnits(formData.base_price);
    if (monthlyMinor === null) {
      toast.error("Enter a base price with at most 2 decimal places");
      return null;
    }

    return {
      ...(isEdit && selectedPlan ? { id: selectedPlan.id } : {}),
      name: formData.name,
      tier: formData.tier,
      monthly_price: formatExactMoneyMinorUnits(monthlyMinor),
      yearly_price: formatExactMoneyMinorUnits(monthlyMinor * 10n),
    };
  };

  const handleCreatePlan = () => {
    const payload = buildPlanPayload(false);
    if (!payload) return;
    createPlan.mutate(payload, {
      onSuccess: () => { setCreatePlanOpen(false); resetForm(); },
    });
  };

  const handleUpdatePlan = () => {
    if (!selectedPlan) return;
    const payload = buildPlanPayload(true);
    if (!payload) return;
    updatePlan.mutate(payload, {
      onSuccess: () => { setEditPlanOpen(false); setSelectedPlan(null); resetForm(); },
    });
  };

  const handleDeletePlan = () => {
    if (planToDelete) {
      deletePlan.mutate(planToDelete, {
        onSuccess: () => { setDeleteConfirmOpen(false); setPlanToDelete(null); },
      });
    }
  };

  const openEditDialog = (plan: SubscriptionPlanData) => {
    setSelectedPlan(plan);
    const limits = (plan.limits as Record<string, unknown>) || {};
    const features = (plan.features as Record<string, unknown>) || {};

    setFormData({
      name: plan.name,
      description: plan.description || "",
      tier: plan.tier || "starter",
      base_price: (plan.price_monthly ?? 0).toString(),
      currency: (features.currency as string) || "KES",
      billing_cycle: "monthly",
      max_institutions: (limits.max_institutions || "").toString(),
      max_students: (limits.max_students || "").toString(),
      max_staff: (limits.max_staff || "").toString(),
      max_storage_gb: (limits.max_storage_gb || "").toString(),
      base_countries: Array.isArray(features.base_countries) ? features.base_countries.join(",") : "",
      pricing_tiers: JSON.stringify(features.pricing_tiers || []),
    });
    setEditPlanOpen(true);
  };

  const closeDialogs = () => {
    setCreatePlanOpen(false);
    setEditPlanOpen(false);
    setSelectedPlan(null);
    resetForm();
  };

  return {
    plans,
    addons,
    isLoading,
    formData,
    setFormData,
    addonFormData,
    setAddonFormData,
    createPlanOpen,
    setCreatePlanOpen,
    editPlanOpen,
    createAddonOpen,
    setCreateAddonOpen,
    deleteConfirmOpen,
    setDeleteConfirmOpen,
    planToDelete,
    setPlanToDelete,
    selectedPlan,
    handleCreatePlan,
    handleUpdatePlan,
    handleDeletePlan,
    openEditDialog,
    closeDialogs,
    resetAddonForm,
  };
}
