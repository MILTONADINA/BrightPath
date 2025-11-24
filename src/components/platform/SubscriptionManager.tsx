import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Edit2, Trash2 } from "lucide-react";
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

type SubscriptionPlan = Database['public']['Tables']['subscription_plans']['Row'];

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
      plan_name: formData.name,
      plan_tier: formData.tier,
      name: formData.name,
      description: formData.description,
      tier: formData.tier,
      currency: formData.currency,
      billing_cycle: formData.billing_cycle,
      base_price: parseFloat(formData.base_price),
      max_institutions: parseInt(formData.max_institutions),
      max_students: parseInt(formData.max_students),
      max_staff: parseInt(formData.max_staff),
      max_storage_gb: parseInt(formData.max_storage_gb),
      base_countries: formData.base_countries.split(",").map(c => c.trim()),
      pricing_tiers: JSON.parse(formData.pricing_tiers),
      tenant_id: null, // Platform-level plans have null tenant_id
    };

    createPlan.mutate(planData as any, {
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
      description: (plan as any).description || "",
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
    <div className="space-y-6">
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
                <Plus className="mr-2 h-4 w-4" />
                Create Plan
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {isLoading ? (
                  <p>Loading plans...</p>
                ) : plans && plans.length > 0 ? (
                  plans.map((plan: SubscriptionPlan) => (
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
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setPlanToDelete(plan.id);
                                setDeleteConfirmOpen(true);
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <p className="text-sm text-muted-foreground mb-4">
                          {(plan as any).description || ""}
                        </p>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Price:</span>
                            <span className="font-semibold">
                              KES {plan.monthly_price}/month
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Classes:</span>
                            <span>{plan.max_classes || 0}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Students:</span>
                            <span>{plan.max_students || 0}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Teachers:</span>
                            <span>{plan.max_teachers || 0}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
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
                <Plus className="mr-2 h-4 w-4" />
                Create Add-on
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {addons && addons.length > 0 ? (
                  (addons || []).map((addon: any) => (
                    <Card key={addon.id}>
                      <CardHeader>
                        <CardTitle className="text-lg">{addon.name}</CardTitle>
                        <Badge>{addon.addon_type}</Badge>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-muted-foreground mb-4">
                          {addon.description}
                        </p>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Price:</span>
                            <span className="font-semibold">
                              {addon.currency} {addon.base_price}/{addon.billing_cycle}
                            </span>
                          </div>
                          {addon.unit && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Unit:</span>
                              <span>{addon.unit}</span>
                            </div>
                          )}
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

      {/* Create Plan Dialog */}
      <Dialog open={createPlanOpen} onOpenChange={setCreatePlanOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Subscription Plan</DialogTitle>
            <DialogDescription>
              Define a new subscription plan with pricing and limits
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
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
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief description of the plan"
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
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
            </div>

            <div className="grid grid-cols-2 gap-4">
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
            </div>

            <div className="grid grid-cols-2 gap-4">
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
            </div>

            <div>
              <Label htmlFor="base_countries">Base Countries (comma-separated)</Label>
              <Input
                id="base_countries"
                value={formData.base_countries}
                onChange={(e) => setFormData({ ...formData, base_countries: e.target.value })}
                placeholder="KE,UG,TZ,RW"
              />
            </div>
          </div>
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
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Subscription Plan</DialogTitle>
            <DialogDescription>
              Update plan details, pricing, and limits
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            {/* Same form fields as create */}
            <div className="grid grid-cols-2 gap-4">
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
            </div>

            <div>
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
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
            </div>

            <div className="grid grid-cols-2 gap-4">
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
            </div>

            <div className="grid grid-cols-2 gap-4">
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
            </div>
          </div>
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
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Create Add-on</DialogTitle>
            <DialogDescription>
              Define a new optional add-on for subscriptions
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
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

            <div className="grid grid-cols-2 gap-4">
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
            </div>

            <div className="grid grid-cols-3 gap-4">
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
            </div>
          </div>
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
    </div>
  );
}
