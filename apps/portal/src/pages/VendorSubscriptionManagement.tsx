import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import Box from "@mui/material/Box";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { formatCurrency } from "@/lib/utils";
import { PLAN_CATALOG_CURRENCY } from "@/lib/platform-billing";
import { toast } from "sonner";
import type { SubscriptionAddon } from "@/lib/api/financial";
import type { SubscriptionPlanData } from "@/lib/api/financial";
import { useVendorSubscriptions } from "@/hooks/useVendorSubscriptions";
import { VendorPlanDialog } from "@/components/platform/VendorPlanDialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const VendorSubscriptionManagement = () => {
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
    createAddonOpen,
    setCreateAddonOpen,
    deleteConfirmOpen,
    setDeleteConfirmOpen,
    setPlanToDelete,
    handleCreatePlan,
    handleUpdatePlan,
    handleDeletePlan,
    openEditDialog,
    closeDialogs,
    resetAddonForm,
  } = useVendorSubscriptions();

  const handleCreateAddon = () => {
    toast.warning("Addon creation requires context not available in standalone form");
  };

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Subscription Management</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage subscription plans, pricing tiers, and add-ons
          </Box>
        </div>

        <Tabs defaultValue="plans" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <TabsList>
            <TabsTrigger value="plans">Subscription Plans</TabsTrigger>
            <TabsTrigger value="addons">Add-ons</TabsTrigger>
          </TabsList>

          <TabsContent value="plans">
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <CardTitle>Subscription Plans</CardTitle>
                  <CardDescription>Create and manage subscription tiers</CardDescription>
                </div>
                <Button onClick={() => setCreatePlanOpen(true)}>
                  <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Create Plan
                </Button>
              </CardHeader>
              <CardContent>
                <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
                  {isLoading ? (
                    <p>Loading plans...</p>
                  ) : plans && plans.length > 0 ? (
                    plans.map((plan) => {
                      const limits = (plan.limits as Record<string, number>) || {};
                      return (
                        <Card key={plan.id} sx={{ overflow: 'hidden' }}>
                          <CardHeader sx={{ bgcolor: 'action.hover' }}>
                            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                              <div>
                                <CardTitle sx={{ fontSize: '1.125rem' }}>{plan.name}</CardTitle>
                                <Badge variant={plan.is_active ? "default" : "secondary"}>
                                  {plan.tier || "standard"}
                                </Badge>
                              </div>
                              <Box sx={{ display: 'flex', gap: 1 }}>
                                <Button variant="ghost" size="icon" onClick={() => openEditDialog(plan as unknown as SubscriptionPlanData)} aria-label={`Edit ${plan.name}`}>
                                  <EditIcon sx={{ height: 16, width: 16 }} />
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => { setPlanToDelete(plan.id); setDeleteConfirmOpen(true); }} aria-label={`Delete ${plan.name}`}>
                                  <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                                </Button>
                              </Box>
                            </Box>
                          </CardHeader>
                          <CardContent sx={{ pt: 2 }}>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>{plan.description}</Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                <Box component="span" sx={{ color: 'text.secondary' }}>Price:</Box>
                                <Box component="span" sx={{ fontWeight: 600 }}>{formatCurrency(plan.price_monthly ?? 0, PLAN_CATALOG_CURRENCY)} / month</Box>
                              </Box>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                <Box component="span" sx={{ color: 'text.secondary' }}>Institutions:</Box>
                                <span>{limits.max_institutions ?? "Unlimited"}</span>
                              </Box>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                <Box component="span" sx={{ color: 'text.secondary' }}>Students:</Box>
                                <span>{limits.max_students ?? "Unlimited"}</span>
                              </Box>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                <Box component="span" sx={{ color: 'text.secondary' }}>Staff:</Box>
                                <span>{limits.max_staff ?? "Unlimited"}</span>
                              </Box>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                <Box component="span" sx={{ color: 'text.secondary' }}>Storage:</Box>
                                <span>{limits.max_storage_gb ? `${limits.max_storage_gb}GB` : "Unlimited"}</span>
                              </Box>
                            </Box>
                          </CardContent>
                        </Card>
                      );
                    })
                  ) : (
                    <Box component="p" sx={{ gridColumn: '1 / -1', textAlign: 'center', color: 'text.secondary' }}>
                      No subscription plans yet. Create your first plan!
                    </Box>
                  )}
                </Box>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="addons">
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <CardTitle>Add-ons</CardTitle>
                  <CardDescription>Manage optional add-ons for subscriptions</CardDescription>
                </div>
                <Button onClick={() => setCreateAddonOpen(true)}>
                  <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Create Add-on
                </Button>
              </CardHeader>
              <CardContent>
                <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
                  {addons && addons.length > 0 ? (
                    addons.map((addon: SubscriptionAddon) => (
                      <Card key={addon.id}>
                        <CardHeader>
                          <CardTitle sx={{ fontSize: '1.125rem' }}>{addon.name}</CardTitle>
                          <Badge>{addon.addon_type}</Badge>
                        </CardHeader>
                        <CardContent>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>{addon.description}</Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Price:</Box>
                            <Box component="span" sx={{ fontWeight: 600 }}>{addon.billing_cycle}</Box>
                          </Box>
                        </CardContent>
                      </Card>
                    ))
                  ) : (
                    <Box component="p" sx={{ gridColumn: '1 / -1', textAlign: 'center', color: 'text.secondary' }}>
                      No add-ons yet. Create your first add-on!
                    </Box>
                  )}
                </Box>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </Box>

      <VendorPlanDialog
        open={createPlanOpen || editPlanOpen}
        isEdit={editPlanOpen}
        formData={formData}
        onFormChange={setFormData}
        onSubmit={editPlanOpen ? handleUpdatePlan : handleCreatePlan}
        onClose={closeDialogs}
      />

      {/* Create Add-on Dialog */}
      <Dialog open={createAddonOpen} onOpenChange={setCreateAddonOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Add-on</DialogTitle>
            <DialogDescription>Define an optional add-on that customers can purchase</DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="addon_name">Add-on Name</Label>
              <Input id="addon_name" value={addonFormData.name} onChange={(e) => setAddonFormData({ ...addonFormData, name: e.target.value })} placeholder="e.g., Extra Institution, SMS Bundle" />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="addon_description">Description</Label>
              <Textarea id="addon_description" value={addonFormData.description} onChange={(e) => setAddonFormData({ ...addonFormData, description: e.target.value })} placeholder="What does this add-on provide?" />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="addon_type">Type</Label>
              <Select value={addonFormData.addon_type} onValueChange={(value) => setAddonFormData({ ...addonFormData, addon_type: value })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="capacity">Capacity</SelectItem>
                  <SelectItem value="feature">Feature</SelectItem>
                  <SelectItem value="integration">Integration</SelectItem>
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="addon_price">Price</Label>
                <Input id="addon_price" type="number" value={addonFormData.base_price} onChange={(e) => setAddonFormData({ ...addonFormData, base_price: e.target.value })} placeholder="2000" />
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="addon_unit">Unit</Label>
                <Input id="addon_unit" value={addonFormData.unit} onChange={(e) => setAddonFormData({ ...addonFormData, unit: e.target.value })} placeholder="per_institution" />
              </Box>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCreateAddonOpen(false); resetAddonForm(); }}>Cancel</Button>
            <Button onClick={handleCreateAddon}>Create Add-on</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete Subscription Plan"
        description="Are you sure you want to delete this plan? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={handleDeletePlan}
        variant="destructive"
      />
    </DashboardLayout>
  );
};

export default VendorSubscriptionManagement;
