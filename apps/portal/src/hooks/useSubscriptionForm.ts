import { useState } from "react";
import {
  useSubscriptionPlans,
  useCreateSubscriptionPlan,
  useUpdateSubscriptionPlan,
  useDeleteSubscriptionPlan,
  useSubscriptionAddons,
  useCreateAddon,
} from "@/hooks/useSubscriptionManagement";
import type { Database } from "@/integrations/supabase/types";

type SubscriptionPlan =
  Database["public"]["Tables"]["subscription_plans"]["Row"];

export interface PlanFormData {
  name: string;
  description: string;
  tier: string;
  base_price: string;
  currency: string;
  billing_cycle: string;
  max_institutions: string;
  max_students: string;
  max_staff: string;
  max_storage_gb: string;
  base_countries: string;
  pricing_tiers: string;
}

export interface AddonFormData {
  name: string;
  description: string;
  addon_type: string;
  base_price: string;
  currency: string;
  billing_cycle: string;
  unit: string;
}

const DEFAULT_PLAN_FORM: PlanFormData = {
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

const DEFAULT_ADDON_FORM: AddonFormData = {
  name: "",
  description: "",
  addon_type: "capacity",
  base_price: "",
  currency: "KES",
  billing_cycle: "monthly",
  unit: "",
};

export function useSubscriptionForm() {
  const [createPlanOpen, setCreatePlanOpen] = useState(false);
  const [editPlanOpen, setEditPlanOpen] = useState(false);
  const [createAddonOpen, setCreateAddonOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(
    null
  );
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [planToDelete, setPlanToDelete] = useState<string | null>(null);

  const { data: plans, isLoading } = useSubscriptionPlans();
  const { data: addons } = useSubscriptionAddons();
  const createPlan = useCreateSubscriptionPlan();
  const updatePlan = useUpdateSubscriptionPlan();
  const deletePlan = useDeleteSubscriptionPlan();
  const createAddon = useCreateAddon();

  const [formData, setFormData] = useState<PlanFormData>(DEFAULT_PLAN_FORM);
  const [addonFormData, setAddonFormData] =
    useState<AddonFormData>(DEFAULT_ADDON_FORM);

  const resetForm = () => setFormData(DEFAULT_PLAN_FORM);
  const resetAddonForm = () => setAddonFormData(DEFAULT_ADDON_FORM);

  const handleCreatePlan = () => {
    const planData = {
      ...formData,
      base_price: parseFloat(formData.base_price),
      max_institutions: parseInt(formData.max_institutions),
      max_students: parseInt(formData.max_students),
      max_staff: parseInt(formData.max_staff),
      max_storage_gb: parseInt(formData.max_storage_gb),
      base_countries: formData.base_countries.split(",").map((c) => c.trim()),
      pricing_tiers: (() => { try { return JSON.parse(formData.pricing_tiers); } catch { return []; } })(),
    };

    createPlan.mutate(planData, {
      onSuccess: () => {
        setCreatePlanOpen(false);
        resetForm();
      },
    });
  };

  const handleUpdatePlan = () => {
    if (!selectedPlan) return;

    const planData = {
      id: selectedPlan.id,
      ...formData,
      base_price: parseFloat(formData.base_price),
      max_institutions: parseInt(formData.max_institutions),
      max_students: parseInt(formData.max_students),
      max_staff: parseInt(formData.max_staff),
      max_storage_gb: parseInt(formData.max_storage_gb),
      base_countries: formData.base_countries.split(",").map((c) => c.trim()),
      pricing_tiers: (() => { try { return JSON.parse(formData.pricing_tiers); } catch { return []; } })(),
    };

    updatePlan.mutate(planData, {
      onSuccess: () => {
        setEditPlanOpen(false);
        setSelectedPlan(null);
        resetForm();
      },
    });
  };

  const handleDeletePlan = () => {
    if (planToDelete) {
      deletePlan.mutate(planToDelete, {
        onSuccess: () => {
          setDeleteConfirmOpen(false);
          setPlanToDelete(null);
        },
      });
    }
  };

  const handleCreateAddon = () => {
    const addon = {
      ...addonFormData,
      base_price: parseFloat(addonFormData.base_price),
    };

    createAddon.mutate(addon, {
      onSuccess: () => {
        setCreateAddonOpen(false);
        resetAddonForm();
      },
    });
  };

  const openEditDialog = (plan: SubscriptionPlan) => {
    setSelectedPlan(plan);
    setFormData({
      name: plan.name,
      description: plan.description || "",
      tier: plan.tier,
      base_price: plan.monthly_price.toString(),
      currency: "KES",
      billing_cycle: "monthly",
      max_institutions: plan.max_classes?.toString() || "1",
      max_students: plan.max_students?.toString() || "0",
      max_staff: plan.max_teachers?.toString() || "0",
      max_storage_gb: "10",
      base_countries: "",
      pricing_tiers: "[]",
    });
    setEditPlanOpen(true);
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
    setEditPlanOpen,
    createAddonOpen,
    setCreateAddonOpen,
    deleteConfirmOpen,
    setDeleteConfirmOpen,
    planToDelete,
    setPlanToDelete,
    createPlan,
    updatePlan,
    createAddon,
    handleCreatePlan,
    handleUpdatePlan,
    handleDeletePlan,
    handleCreateAddon,
    openEditDialog,
  };
}
