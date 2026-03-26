import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useSubscriptionPlans,
  useCreateSubscriptionPlan,
  useUpdateSubscriptionPlan,
  useDeleteSubscriptionPlan,
  useSubscriptionAddons,
  useCreateAddon
} from "@/hooks/useSubscriptionManagement";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import type { Database } from "@/integrations/supabase/types";
import { Box } from "@mui/material";

type SubscriptionPlan = Database['public']['Tables']['subscription_plans']['Row'];
type AddonCatalog = Database['public']['Tables']['addon_catalog']['Row'];

export function SubscriptionManager() {
  const [createPlanOpen, setCreatePlanOpen] = useState(false);
  const [editPlanOpen, setEditPlanOpen] = useState(false);
  const [createAddonOpen, setCreateAddonOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [planToDelete, setPlanToDelete] = useState<string | null>(null);

  const { data: plans, isLoading } = useSubscriptionPlans();
  const { data: addons } = useSubscriptionAddons();
  const createPlan = useCreateSubscriptionPlan();
  const updatePlan = useUpdateSubscriptionPlan();
  const deletePlan = useDeleteSubscriptionPlan();
  const createAddon = useCreateAddon();

  const [formData, setFormData] = useState({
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
  });

  const [addonFormData, setAddonFormData] = useState({
    name: "",
    description: "",
    addon_type: "capacity",
    base_price: "",
    currency: "KES",
    billing_cycle: "monthly",
    unit: "",
  });

  const handleCreatePlan = () => {
    const planData = {
      ...formData,
      base_price: parseFloat(formData.base_price),
      max_institutions: parseInt(formData.max_institutions),
      max_students: parseInt(formData.max_students),
      max_staff: parseInt(formData.max_staff),
      max_storage_gb: parseInt(formData.max_storage_gb),
      base_countries: formData.base_countries.split(",").map(c => c.trim()),
      pricing_tiers: JSON.parse(formData.pricing_tiers),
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
      base_countries: formData.base_countries.split(",").map(c => c.trim()),
      pricing_tiers: JSON.parse(formData.pricing_tiers),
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

  const resetForm = () => {
    setFormData({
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
    });
  };

  const resetAddonForm = () => {
    setAddonFormData({
      name: "",
      description: "",
      addon_type: "capacity",
      base_price: "",
      currency: "KES",
      billing_cycle: "monthly",
      unit: "",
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

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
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
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
                {isLoading ? (
                  <p>Loading plans...</p>
                ) : plans && plans.length > 0 ? (
                  plans.map((plan: SubscriptionPlan) => (
                    <Card key={plan.id} sx={{ overflow: 'hidden' }}>
                      <CardHeader sx={{ bgcolor: 'action.hover' }}>
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                          <div>
                            <CardTitle sx={{ fontSize: '1.125rem' }}>{plan.name}</CardTitle>
                            <Badge variant={plan.is_active ? "default" : "secondary"}>
                              {plan.tier}
                            </Badge>
                          </div>
                          <Box sx={{ display: 'flex', gap: 1 }}>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditDialog(plan)}
                            >
                              <EditIcon sx={{ height: 16, width: 16 }} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setPlanToDelete(plan.id);
                                setDeleteConfirmOpen(true);
                              }}
                            >
                              <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                            </Button>
                          </Box>
                        </Box>
                      </CardHeader>
                      <CardContent sx={{ pt: 2 }}>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                          {plan.description || ""}
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Box component="span" sx={{ color: 'text.secondary' }}>Price:</Box>
                            <Box component="span" sx={{ fontWeight: 600 }}>
                              KES {plan.monthly_price}/month
                            </Box>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Box component="span" sx={{ color: 'text.secondary' }}>Classes:</Box>
                            <span>{plan.max_classes || 0}</span>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Box component="span" sx={{ color: 'text.secondary' }}>Students:</Box>
                            <span>{plan.max_students || 0}</span>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Box component="span" sx={{ color: 'text.secondary' }}>Teachers:</Box>
                            <span>{plan.max_teachers || 0}</span>
                          </Box>
                        </Box>
                      </CardContent>
                    </Card>
                  ))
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
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
                {addons && addons.length > 0 ? (
                  addons.map((addon: AddonCatalog) => (
                    <Card key={addon.id}>
                      <CardHeader>
                        <CardTitle sx={{ fontSize: '1.125rem' }}>{addon.name}</CardTitle>
                        <Badge>{addon.addon_type}</Badge>
                      </CardHeader>
                      <CardContent>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                          {addon.description}
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Box component="span" sx={{ color: 'text.secondary' }}>Price:</Box>
                            <Box component="span" sx={{ fontWeight: 600 }}>
                              {addon.currency} {addon.base_price}/{addon.billing_cycle}
                            </Box>
                          </Box>
                          {addon.unit && (
                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                              <Box component="span" sx={{ color: 'text.secondary' }}>Unit:</Box>
                              <span>{addon.unit}</span>
                            </Box>
                          )}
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

      {/* Create Plan Dialog */}
      <Dialog open={createPlanOpen} onOpenChange={setCreatePlanOpen}>
        <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
          <DialogHeader>
            <DialogTitle>Create Subscription Plan</DialogTitle>
            <DialogDescription>
              Define a new subscription plan with pricing and limits
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <div>
                <Label htmlFor="name">Plan Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Starter Plan"
                />
              </div>
              <div>
                <Label htmlFor="tier">Tier</Label>
                <Select value={formData.tier} onValueChange={(value) => setFormData({ ...formData, tier: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="free">Free</SelectItem>
                    <SelectItem value="starter">Starter</SelectItem>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="enterprise">Enterprise</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </Box>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief description of the plan"
              />
            </div>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
              <div>
                <Label htmlFor="base_price">Base Price</Label>
                <Input
                  id="base_price"
                  type="number"
                  value={formData.base_price}
                  onChange={(e) => setFormData({ ...formData, base_price: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label htmlFor="currency">Currency</Label>
                <Select value={formData.currency} onValueChange={(value) => setFormData({ ...formData, currency: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="KES">KES</SelectItem>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="GBP">GBP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="billing_cycle">Billing Cycle</Label>
                <Select value={formData.billing_cycle} onValueChange={(value) => setFormData({ ...formData, billing_cycle: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <div>
                <Label htmlFor="max_institutions">Max Institutions</Label>
                <Input
                  id="max_institutions"
                  type="number"
                  value={formData.max_institutions}
                  onChange={(e) => setFormData({ ...formData, max_institutions: e.target.value })}
                  placeholder="e.g., 5"
                />
              </div>
              <div>
                <Label htmlFor="max_students">Max Students</Label>
                <Input
                  id="max_students"
                  type="number"
                  value={formData.max_students}
                  onChange={(e) => setFormData({ ...formData, max_students: e.target.value })}
                  placeholder="e.g., 1000"
                />
              </div>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <div>
                <Label htmlFor="max_staff">Max Staff</Label>
                <Input
                  id="max_staff"
                  type="number"
                  value={formData.max_staff}
                  onChange={(e) => setFormData({ ...formData, max_staff: e.target.value })}
                  placeholder="e.g., 50"
                />
              </div>
              <div>
                <Label htmlFor="max_storage_gb">Max Storage (GB)</Label>
                <Input
                  id="max_storage_gb"
                  type="number"
                  value={formData.max_storage_gb}
                  onChange={(e) => setFormData({ ...formData, max_storage_gb: e.target.value })}
                  placeholder="e.g., 10"
                />
              </div>
            </Box>

            <div>
              <Label htmlFor="base_countries">Base Countries (comma-separated)</Label>
              <Input
                id="base_countries"
                value={formData.base_countries}
                onChange={(e) => setFormData({ ...formData, base_countries: e.target.value })}
                placeholder="KE,UG,TZ,RW"
              />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreatePlanOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreatePlan} disabled={createPlan.isPending}>
              {createPlan.isPending ? "Creating..." : "Create Plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Plan Dialog */}
      <Dialog open={editPlanOpen} onOpenChange={setEditPlanOpen}>
        <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
          <DialogHeader>
            <DialogTitle>Edit Subscription Plan</DialogTitle>
            <DialogDescription>
              Update plan details, pricing, and limits
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2 }}>
            {/* Same form fields as create */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <div>
                <Label htmlFor="edit-name">Plan Name</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-tier">Tier</Label>
                <Select value={formData.tier} onValueChange={(value) => setFormData({ ...formData, tier: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="free">Free</SelectItem>
                    <SelectItem value="starter">Starter</SelectItem>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="enterprise">Enterprise</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </Box>

            <div>
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
              <div>
                <Label htmlFor="edit-price">Base Price</Label>
                <Input
                  id="edit-price"
                  type="number"
                  value={formData.base_price}
                  onChange={(e) => setFormData({ ...formData, base_price: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-currency">Currency</Label>
                <Select value={formData.currency} onValueChange={(value) => setFormData({ ...formData, currency: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="KES">KES</SelectItem>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="GBP">GBP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-cycle">Billing Cycle</Label>
                <Select value={formData.billing_cycle} onValueChange={(value) => setFormData({ ...formData, billing_cycle: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <div>
                <Label htmlFor="edit-institutions">Max Institutions</Label>
                <Input
                  id="edit-institutions"
                  type="number"
                  value={formData.max_institutions}
                  onChange={(e) => setFormData({ ...formData, max_institutions: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-students">Max Students</Label>
                <Input
                  id="edit-students"
                  type="number"
                  value={formData.max_students}
                  onChange={(e) => setFormData({ ...formData, max_students: e.target.value })}
                />
              </div>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <div>
                <Label htmlFor="edit-staff">Max Staff</Label>
                <Input
                  id="edit-staff"
                  type="number"
                  value={formData.max_staff}
                  onChange={(e) => setFormData({ ...formData, max_staff: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-storage">Max Storage (GB)</Label>
                <Input
                  id="edit-storage"
                  type="number"
                  value={formData.max_storage_gb}
                  onChange={(e) => setFormData({ ...formData, max_storage_gb: e.target.value })}
                />
              </div>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditPlanOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdatePlan} disabled={updatePlan.isPending}>
              {updatePlan.isPending ? "Updating..." : "Update Plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Add-on Dialog */}
      <Dialog open={createAddonOpen} onOpenChange={setCreateAddonOpen}>
        <DialogContent sx={{ maxWidth: 'xl' }}>
          <DialogHeader>
            <DialogTitle>Create Add-on</DialogTitle>
            <DialogDescription>
              Define a new optional add-on for subscriptions
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2 }}>
            <div>
              <Label htmlFor="addon-name">Add-on Name</Label>
              <Input
                id="addon-name"
                value={addonFormData.name}
                onChange={(e) => setAddonFormData({ ...addonFormData, name: e.target.value })}
                placeholder="e.g., Extra Storage"
              />
            </div>

            <div>
              <Label htmlFor="addon-description">Description</Label>
              <Textarea
                id="addon-description"
                value={addonFormData.description}
                onChange={(e) => setAddonFormData({ ...addonFormData, description: e.target.value })}
                placeholder="Brief description"
              />
            </div>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <div>
                <Label htmlFor="addon-type">Type</Label>
                <Select value={addonFormData.addon_type} onValueChange={(value) => setAddonFormData({ ...addonFormData, addon_type: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="capacity">Capacity</SelectItem>
                    <SelectItem value="feature">Feature</SelectItem>
                    <SelectItem value="support">Support</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="addon-unit">Unit</Label>
                <Input
                  id="addon-unit"
                  value={addonFormData.unit}
                  onChange={(e) => setAddonFormData({ ...addonFormData, unit: e.target.value })}
                  placeholder="e.g., GB, users"
                />
              </div>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
              <div>
                <Label htmlFor="addon-price">Price</Label>
                <Input
                  id="addon-price"
                  type="number"
                  value={addonFormData.base_price}
                  onChange={(e) => setAddonFormData({ ...addonFormData, base_price: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="addon-currency">Currency</Label>
                <Select value={addonFormData.currency} onValueChange={(value) => setAddonFormData({ ...addonFormData, currency: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="KES">KES</SelectItem>
                    <SelectItem value="USD">USD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="addon-cycle">Cycle</Label>
                <Select value={addonFormData.billing_cycle} onValueChange={(value) => setAddonFormData({ ...addonFormData, billing_cycle: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateAddonOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateAddon} disabled={createAddon.isPending}>
              {createAddon.isPending ? "Creating..." : "Create Add-on"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
