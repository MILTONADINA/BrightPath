/**
 * Hook for vendor subscription CRUD operations
 * Extracted from VendorSubscriptionManagement page
 */

import { useState } from "react";
import {
  useSubscriptionPlans,
  useCreateSubscriptionPlan,
  useUpdateSubscriptionPlan,
  useDeleteSubscriptionPlan,
  useSubscriptionAddons,
} from "@/hooks/useSubscriptionManagement";
import type { SubscriptionPlanData } from "@/lib/api/financial";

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

  const buildPlanPayload = (isEdit: boolean) => {
    const limits = {
      max_institutions: parseInt(formData.max_institutions) || 0,
      max_students: parseInt(formData.max_students) || 0,
      max_staff: parseInt(formData.max_staff) || 0,
      max_storage_gb: parseInt(formData.max_storage_gb) || 0,
    };

    const features = [
      `currency:${formData.currency}`,
      `countries:${formData.base_countries}`,
      ...(() => { try { return JSON.parse(formData.pricing_tiers); } catch { return []; } })()
        .map((t: string) => `tier:${t}`),
    ];

    const base: Record<string, unknown> = {
      name: formData.name,
      description: formData.description,
      tier: formData.tier,
      price_monthly: parseFloat(formData.base_price) || 0,
      price_annually: (parseFloat(formData.base_price) || 0) * 10,
      features,
      limits,
    };

    if (!isEdit) base.is_active = true;
    if (isEdit && selectedPlan) base.id = selectedPlan.id;

    return base;
  };

  const handleCreatePlan = () => {
    createPlan.mutate(buildPlanPayload(false), {
      onSuccess: () => { setCreatePlanOpen(false); resetForm(); },
    });
  };

  const handleUpdatePlan = () => {
    if (!selectedPlan) return;
    updatePlan.mutate(buildPlanPayload(true), {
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
