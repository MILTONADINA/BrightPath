import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlanSelector } from "@/components/platform/PlanSelector";
import { BillingHistory } from "@/components/platform/BillingHistory";
import {
  PlanFormDialog,
  AddonFormDialog,
} from "@/components/platform/SubscriptionStatus";
import { useSubscriptionForm } from "@/hooks/useSubscriptionForm";
import { Box } from "@mui/material";

export function SubscriptionManager() {
  const {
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
    createPlan,
    updatePlan,
    createAddon,
    handleCreatePlan,
    handleUpdatePlan,
    handleCreateAddon,
    openEditDialog,
  } = useSubscriptionForm();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Tabs
        defaultValue="plans"
        sx={{ display: "flex", flexDirection: "column", gap: 3 }}
      >
        <TabsList>
          <TabsTrigger value="plans">Subscription Plans</TabsTrigger>
          <TabsTrigger value="addons">Add-ons</TabsTrigger>
        </TabsList>

        <TabsContent value="plans">
          <PlanSelector
            plans={plans}
            isLoading={isLoading}
            onCreatePlan={() => setCreatePlanOpen(true)}
            onEditPlan={openEditDialog}
          />
        </TabsContent>

        <TabsContent value="addons">
          <BillingHistory
            addons={addons}
            onCreateAddon={() => setCreateAddonOpen(true)}
          />
        </TabsContent>
      </Tabs>

      {/* Create Plan Dialog */}
      <PlanFormDialog
        open={createPlanOpen}
        onOpenChange={setCreatePlanOpen}
        title="Create Subscription Plan"
        description="Define a new subscription plan with pricing and limits"
        formData={formData}
        onFormDataChange={setFormData}
        onSubmit={handleCreatePlan}
        isPending={createPlan.isPending}
        submitLabel="Create Plan"
        pendingLabel="Creating..."
      />

      {/* Edit Plan Dialog */}
      <PlanFormDialog
        open={editPlanOpen}
        onOpenChange={setEditPlanOpen}
        title="Edit Subscription Plan"
        description="Update plan details, pricing, and limits"
        formData={formData}
        onFormDataChange={setFormData}
        onSubmit={handleUpdatePlan}
        isPending={updatePlan.isPending}
        submitLabel="Update Plan"
        pendingLabel="Updating..."
        idPrefix="edit"
      />

      {/* Create Add-on Dialog */}
      <AddonFormDialog
        open={createAddonOpen}
        onOpenChange={setCreateAddonOpen}
        formData={addonFormData}
        onFormDataChange={setAddonFormData}
        onSubmit={handleCreateAddon}
        isPending={createAddon.isPending}
      />
    </Box>
  );
}
