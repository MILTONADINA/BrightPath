import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSubscriptionPlans, useCreateSubscriptionPlan, useUpdateSubscriptionPlan, useDeleteSubscriptionPlan, useSubscriptionAddons, useCreateAddon } from "@/hooks/useSubscriptionManagement";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { Database } from "@/integrations/supabase/types";

type SubscriptionPlan = Database['public']['Tables']['subscription_plans']['Row'];

const VendorSubscriptionManagement = () => {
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
    const limits = {
      max_institutions: parseInt(formData.max_institutions) || 0,
      max_students: parseInt(formData.max_students) || 0,
      max_staff: parseInt(formData.max_staff) || 0,
      max_storage_gb: parseInt(formData.max_storage_gb) || 0,
    };

    const planData = {
      name: formData.name,
      description: formData.description,
      tier: formData.tier as Database["public"]["Enums"]["plan_tier"],
      base_price: parseFloat(formData.base_price) || 0,
      billing_cycle: formData.billing_cycle as Database["public"]["Enums"]["billing_cycle"],
      features: {
        currency: formData.currency,
        base_countries: formData.base_countries.split(",").map(c => c.trim()),
        pricing_tiers: JSON.parse(formData.pricing_tiers),
      },
      limits: limits,
      is_active: true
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

    const limits = {
      max_institutions: parseInt(formData.max_institutions) || 0,
      max_students: parseInt(formData.max_students) || 0,
      max_staff: parseInt(formData.max_staff) || 0,
      max_storage_gb: parseInt(formData.max_storage_gb) || 0,
    };

    const planData = {
      id: selectedPlan.id,
      name: formData.name,
      description: formData.description,
      tier: formData.tier as Database["public"]["Enums"]["plan_tier"],
      base_price: parseFloat(formData.base_price) || 0,
      billing_cycle: formData.billing_cycle as Database["public"]["Enums"]["billing_cycle"],
      features: {
        currency: formData.currency,
        base_countries: formData.base_countries.split(",").map(c => c.trim()),
        pricing_tiers: JSON.parse(formData.pricing_tiers),
      },
      limits: limits,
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
    // Note: This needs to be adjusted based on actual addon usage in subscriptions
    // Current schema requires subscription_id, but this form creates a catalog item?
    // For now logging warning
    console.warn("Addon creation requires context not available in standalone form");
    
    // const addon = {
    //   ...addonFormData,
    //   base_price: parseFloat(addonFormData.base_price),
    // };

    // createAddon.mutate(addon, {
    //   onSuccess: () => {
    //     setCreateAddonOpen(false);
    //     resetAddonForm();
    //   },
    // });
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
    const limits = (plan.limits as Record<string, unknown>) || {};
    const features = (plan.features as Record<string, unknown>) || {};
    
    setFormData({
      name: plan.name,
      description: plan.description || "",
      tier: plan.tier,
      base_price: plan.base_price.toString(),
      currency: features.currency || "KES",
      billing_cycle: plan.billing_cycle || "monthly",
      max_institutions: (limits.max_institutions || "").toString(),
      max_students: (limits.max_students || "").toString(),
      max_staff: (limits.max_staff || "").toString(),
      max_storage_gb: (limits.max_storage_gb || "").toString(),
      base_countries: Array.isArray(features.base_countries) ? features.base_countries.join(",") : "",
      pricing_tiers: JSON.stringify(features.pricing_tiers || []),
    });
    setEditPlanOpen(true);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Subscription Management</h1>
          <p className="text-muted-foreground">
            Manage subscription plans, pricing tiers, and add-ons
          </p>
        </div>

        <Tabs defaultValue="plans" className="space-y-6">
          <TabsList>
            <TabsTrigger value="plans">Subscription Plans</TabsTrigger>
            <TabsTrigger value="addons">Add-ons</TabsTrigger>
          </TabsList>

          <TabsContent value="plans">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Subscription Plans</CardTitle>
                  <CardDescription>Create and manage subscription tiers</CardDescription>
                </div>
                <Button onClick={() => setCreatePlanOpen(true)}>
                  <AddIcon className="mr-2 h-4 w-4" />
                  Create Plan
                </Button>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {isLoading ? (
                    <p>Loading plans...</p>
                  ) : plans && plans.length > 0 ? (
                    plans.map((plan) => {
                      const limits = (plan.limits as Record<string, number>) || {};
                      
                      return (
                      <Card key={plan.id} className="overflow-hidden">
                        <CardHeader className="bg-muted/50">
                          <div className="flex items-start justify-between">
                            <div>
                              <CardTitle className="text-lg">{plan.name}</CardTitle>
                              <Badge variant={plan.is_active ? "default" : "secondary"}>
                                {plan.tier}
                              </Badge>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditDialog(plan)}
                              >
                                <EditIcon className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setPlanToDelete(plan.id);
                                  setDeleteConfirmOpen(true);
                                }}
                              >
                                <DeleteIcon className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="pt-4">
                          <p className="text-sm text-muted-foreground mb-4">
                            {plan.description}
                          </p>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Price:</span>
                              <span className="font-semibold">
                                {formatCurrency(plan.base_price, "KES")} / {plan.billing_cycle}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Institutions:</span>
                              <span>{limits.max_institutions ?? "Unlimited"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Students:</span>
                              <span>{limits.max_students ?? "Unlimited"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Staff:</span>
                              <span>{limits.max_staff ?? "Unlimited"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Storage:</span>
                              <span>{limits.max_storage_gb ? `${limits.max_storage_gb}GB` : "Unlimited"}</span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      );
                    })
                  ) : (
                    <p className="col-span-full text-center text-muted-foreground">
                      No subscription plans yet. Create your first plan!
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="addons">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Add-ons</CardTitle>
                  <CardDescription>Manage optional add-ons for subscriptions</CardDescription>
                </div>
                <Button onClick={() => setCreateAddonOpen(true)}>
                  <AddIcon className="mr-2 h-4 w-4" />
                  Create Add-on
                </Button>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {addons && addons.length > 0 ? (
                    // @ts-expect-error - Types regenerate after migration
                    addons.map((addon: unknown) => (
                      <Card key={addon.id}>
                        <CardHeader>
                          <CardTitle className="text-lg">{addon.name}</CardTitle>
                          <Badge>{addon.addon_type}</Badge>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm text-muted-foreground mb-4">
                            {addon.description}
                          </p>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-muted-foreground">Price:</span>
                            <span className="font-semibold">
                              {addon.currency} {addon.base_price}/{addon.unit || addon.billing_cycle}
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  ) : (
                    <p className="col-span-full text-center text-muted-foreground">
                      No add-ons yet. Create your first add-on!
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Create/Edit Plan Dialog */}
      <Dialog open={createPlanOpen || editPlanOpen} onOpenChange={(open) => {
        if (!open) {
          setCreatePlanOpen(false);
          setEditPlanOpen(false);
          setSelectedPlan(null);
          resetForm();
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editPlanOpen ? "Edit Subscription Plan" : "Create Subscription Plan"}
            </DialogTitle>
            <DialogDescription>
              {editPlanOpen ? "Update the subscription plan details" : "Define a new subscription tier for your customers"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Plan Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Starter, Professional, Enterprise"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief description of what's included"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="tier">Tier</Label>
                <Select value={formData.tier} onValueChange={(value) => setFormData({ ...formData, tier: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="starter">Starter</SelectItem>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="enterprise">Enterprise</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="billing_cycle">Billing Cycle</Label>
                <Select value={formData.billing_cycle} onValueChange={(value) => setFormData({ ...formData, billing_cycle: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="base_price">Base Price</Label>
                <Input
                  id="base_price"
                  type="number"
                  value={formData.base_price}
                  onChange={(e) => setFormData({ ...formData, base_price: e.target.value })}
                  placeholder="5000"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="currency">Currency</Label>
                <Input
                  id="currency"
                  value={formData.currency}
                  onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                  placeholder="KES"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="max_institutions">Max Institutions</Label>
                <Input
                  id="max_institutions"
                  type="number"
                  value={formData.max_institutions}
                  onChange={(e) => setFormData({ ...formData, max_institutions: e.target.value })}
                  placeholder="1"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="max_students">Max Students</Label>
                <Input
                  id="max_students"
                  type="number"
                  value={formData.max_students}
                  onChange={(e) => setFormData({ ...formData, max_students: e.target.value })}
                  placeholder="200"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="max_staff">Max Staff</Label>
                <Input
                  id="max_staff"
                  type="number"
                  value={formData.max_staff}
                  onChange={(e) => setFormData({ ...formData, max_staff: e.target.value })}
                  placeholder="20"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="max_storage_gb">Max Storage (GB)</Label>
                <Input
                  id="max_storage_gb"
                  type="number"
                  value={formData.max_storage_gb}
                  onChange={(e) => setFormData({ ...formData, max_storage_gb: e.target.value })}
                  placeholder="5"
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="base_countries">Base Countries (comma-separated)</Label>
              <Input
                id="base_countries"
                value={formData.base_countries}
                onChange={(e) => setFormData({ ...formData, base_countries: e.target.value })}
                placeholder="KE,UG,TZ,RW"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="pricing_tiers">Country-Specific Pricing (JSON)</Label>
              <Textarea
                id="pricing_tiers"
                value={formData.pricing_tiers}
                onChange={(e) => setFormData({ ...formData, pricing_tiers: e.target.value })}
                placeholder='[{"country_code": "US", "price": 50, "currency": "USD"}]'
                rows={3}
              />
              <p className="text-xs text-muted-foreground">
                Optional: Define different prices for specific countries
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setCreatePlanOpen(false);
              setEditPlanOpen(false);
              setSelectedPlan(null);
              resetForm();
            }}>
              Cancel
            </Button>
            <Button onClick={editPlanOpen ? handleUpdatePlan : handleCreatePlan}>
              {editPlanOpen ? "Update Plan" : "Create Plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Add-on Dialog */}
      <Dialog open={createAddonOpen} onOpenChange={setCreateAddonOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Add-on</DialogTitle>
            <DialogDescription>
              Define an optional add-on that customers can purchase
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="addon_name">Add-on Name</Label>
              <Input
                id="addon_name"
                value={addonFormData.name}
                onChange={(e) => setAddonFormData({ ...addonFormData, name: e.target.value })}
                placeholder="e.g., Extra Institution, SMS Bundle"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="addon_description">Description</Label>
              <Textarea
                id="addon_description"
                value={addonFormData.description}
                onChange={(e) => setAddonFormData({ ...addonFormData, description: e.target.value })}
                placeholder="What does this add-on provide?"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="addon_type">Type</Label>
              <Select value={addonFormData.addon_type} onValueChange={(value) => setAddonFormData({ ...addonFormData, addon_type: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="capacity">Capacity</SelectItem>
                  <SelectItem value="feature">Feature</SelectItem>
                  <SelectItem value="integration">Integration</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="addon_price">Price</Label>
                <Input
                  id="addon_price"
                  type="number"
                  value={addonFormData.base_price}
                  onChange={(e) => setAddonFormData({ ...addonFormData, base_price: e.target.value })}
                  placeholder="2000"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="addon_unit">Unit</Label>
                <Input
                  id="addon_unit"
                  value={addonFormData.unit}
                  onChange={(e) => setAddonFormData({ ...addonFormData, unit: e.target.value })}
                  placeholder="per_institution"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setCreateAddonOpen(false);
              resetAddonForm();
            }}>
              Cancel
            </Button>
            <Button onClick={handleCreateAddon}>
              Create Add-on
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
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
