import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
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
    deleteConfirmOpen,
    setDeleteConfirmOpen,
    setPlanToDelete,
    createPlan,
    updatePlan,
    createAddon,
    handleCreatePlan,
    handleUpdatePlan,
    handleDeletePlan,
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
            onDeletePlan={(planId) => {
              setPlanToDelete(planId);
              setDeleteConfirmOpen(true);
            }}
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

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete Subscription Plan"
        description="Are you sure you want to delete this plan? This action cannot be undone."
        onConfirm={handleDeletePlan}
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
      />
    </Box>
  );
}
