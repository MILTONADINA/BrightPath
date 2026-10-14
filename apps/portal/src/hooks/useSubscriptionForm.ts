import { useState } from "react";
import { toast } from "sonner";
import { normalizeExactMoney } from "@/lib/exact-money";
import {
  useSubscriptionPlans,
  useCreateSubscriptionPlan,
  useUpdateSubscriptionPlan,
  useDeleteSubscriptionPlan,
  useSubscriptionAddons,
  useCreateAddon,
} from "@/hooks/useSubscriptionManagement";
import type { SubscriptionPlanData } from "@/lib/api/financial/subscription-management";

type SubscriptionPlan = SubscriptionPlanData & {
  monthly_price?: string;
  max_classes?: number;
  max_teachers?: number;
};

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

/**
 * `monthly_price` is an @IsExactMoney string on UpsertSubscriptionPlanDto — a
 * number (or the NaN that `parseFloat("")` used to send) is a 400. Refuse the
 * value here with a message instead of coercing it into a different price.
 */
const PRICE_ERROR = "Enter a base price with at most 2 decimal places";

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
    // UpsertSubscriptionPlanDto only accepts { name, tier, monthly_price,
    // yearly_price } — the other form fields (max_*, base_countries,
    // pricing_tiers, currency, billing_cycle) are not persisted and would 400.
    const monthly_price = normalizeExactMoney(formData.base_price);
    if (monthly_price === null) return void toast.error(PRICE_ERROR);
    const planData = {
      name: formData.name,
      tier: formData.tier,
      monthly_price,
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

    // Same DTO whitelist as create; id makes /platform/subscription-plans upsert.
    const monthly_price = normalizeExactMoney(formData.base_price);
    if (monthly_price === null) return void toast.error(PRICE_ERROR);
    const planData = {
      id: selectedPlan.id,
      name: formData.name,
      tier: formData.tier,
      monthly_price,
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
    // Map to the CreateSubscriptionAddonDto shape (price from base_price;
    // addon_type/description carried through). currency/billing_cycle/unit have
    // no backing column and would 400 under forbidNonWhitelisted.
    // INV-MONEY-002: `price` is @IsExactMoney. The form field is ALREADY a
    // string — send that text, do not parseFloat it into the ledger.
    const price = normalizeExactMoney(addonFormData.base_price);
    if (price === null) {
      toast.error('Enter an add-on price with at most 2 decimal places');
      return;
    }
    const addon = {
      name: addonFormData.name,
      description: addonFormData.description,
      addon_type: addonFormData.addon_type,
      price,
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
      tier: plan.tier || "starter",
      base_price: (plan.monthly_price ?? plan.price_monthly ?? "0").toString(),
      currency: "KES",
      billing_cycle: "monthly",
      max_institutions: plan.max_classes?.toString() || plan.max_students?.toString() || "1",
      max_students: plan.max_students?.toString() || "0",
      max_staff: plan.max_teachers?.toString() || plan.max_staff?.toString() || "0",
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
