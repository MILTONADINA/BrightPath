import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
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
import { useSubscriptionPlans, useCreateSubscriptionPlan, useUpdateSubscriptionPlan, useDeleteSubscriptionPlan, useSubscriptionAddons } from "@/hooks/useSubscriptionManagement";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";
import type { SubscriptionPlanData, SubscriptionAddon } from "@/lib/api/financial";
import Box from "@mui/material/Box";

const VendorSubscriptionManagement = () => {
  const [createPlanOpen, setCreatePlanOpen] = useState(false);
  const [editPlanOpen, setEditPlanOpen] = useState(false);
  const [createAddonOpen, setCreateAddonOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanData | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [planToDelete, setPlanToDelete] = useState<string | null>(null);

  const { data: plans, isLoading } = useSubscriptionPlans();
  const { data: addons } = useSubscriptionAddons();
  const createPlan = useCreateSubscriptionPlan();
  const updatePlan = useUpdateSubscriptionPlan();
  const deletePlan = useDeleteSubscriptionPlan();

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
      tier: formData.tier,
      price_monthly: parseFloat(formData.base_price) || 0,
      price_annually: (parseFloat(formData.base_price) || 0) * 10, // 10-month equivalent for annual
      features: [
        `currency:${formData.currency}`,
        `countries:${formData.base_countries}`,
        ...(() => { try { return JSON.parse(formData.pricing_tiers); } catch { return []; } })().map((t: string) => `tier:${t}`),
      ],
      limits: limits,
      is_active: true,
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
      tier: formData.tier,
      price_monthly: parseFloat(formData.base_price) || 0,
      price_annually: (parseFloat(formData.base_price) || 0) * 10,
      features: [
        `currency:${formData.currency}`,
        `countries:${formData.base_countries}`,
        ...(() => { try { return JSON.parse(formData.pricing_tiers); } catch { return []; } })().map((t: string) => `tier:${t}`),
      ],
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
    toast.warning("Addon creation requires context not available in standalone form");
    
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
                <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                  {isLoading ? (
                    <p>Loading plans...</p>
                  ) : plans && plans.length > 0 ? (
                    plans.map((plan) => {
                      const limits = (plan.limits as Record<string, number>) || {};
                      
                      return (
                      <Card key={plan.id} sx={{ overflow: 'hidden' }}>
                        <CardHeader className="bg-muted/50">
                          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                            <div>
                              <CardTitle sx={{ fontSize: '1.125rem' }}>{plan.name}</CardTitle>
                              <Badge variant={plan.is_active ? "default" : "secondary"}>
                                {plan.tier || "standard"}
                              </Badge>
                            </div>
                            <Box sx={{ display: 'flex', gap: 1 }}>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditDialog(plan as unknown as SubscriptionPlanData)}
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
                            {plan.description}
                          </Box>
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                              <Box component="span" sx={{ color: 'text.secondary' }}>Price:</Box>
                              <Box component="span" sx={{ fontWeight: 600 }}>
                                {formatCurrency(plan.price_monthly ?? 0, "KES")} / month
                              </Box>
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
                <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                  {addons && addons.length > 0 ? (
                    addons.map((addon: SubscriptionAddon) => (
                      <Card key={addon.id}>
                        <CardHeader>
                          <CardTitle sx={{ fontSize: '1.125rem' }}>{addon.name}</CardTitle>
                          <Badge>{addon.addon_type}</Badge>
                        </CardHeader>
                        <CardContent>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                            {addon.description}
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Price:</Box>
                            <Box component="span" sx={{ fontWeight: 600 }}>
                              {addon.billing_cycle}
                            </Box>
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

      {/* Create/Edit Plan Dialog */}
      <Dialog open={createPlanOpen || editPlanOpen} onOpenChange={(open) => {
        if (!open) {
          setCreatePlanOpen(false);
          setEditPlanOpen(false);
          setSelectedPlan(null);
          resetForm();
        }
      }}>
        <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
          <DialogHeader>
            <DialogTitle>
              {editPlanOpen ? "Edit Subscription Plan" : "Create Subscription Plan"}
            </DialogTitle>
            <DialogDescription>
              {editPlanOpen ? "Update the subscription plan details" : "Define a new subscription tier for your customers"}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="name">Plan Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Starter, Professional, Enterprise"
              />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief description of what's included"
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'grid', gap: 1 }}>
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
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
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
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="base_price">Base Price</Label>
                <Input
                  id="base_price"
                  type="number"
                  value={formData.base_price}
                  onChange={(e) => setFormData({ ...formData, base_price: e.target.value })}
                  placeholder="5000"
                />
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="currency">Currency</Label>
                <Input
                  id="currency"
                  value={formData.currency}
                  onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                  placeholder="KES"
                />
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="max_institutions">Max Institutions</Label>
                <Input
                  id="max_institutions"
                  type="number"
                  value={formData.max_institutions}
                  onChange={(e) => setFormData({ ...formData, max_institutions: e.target.value })}
                  placeholder="1"
                />
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="max_students">Max Students</Label>
                <Input
                  id="max_students"
                  type="number"
                  value={formData.max_students}
                  onChange={(e) => setFormData({ ...formData, max_students: e.target.value })}
                  placeholder="200"
                />
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="max_staff">Max Staff</Label>
                <Input
                  id="max_staff"
                  type="number"
                  value={formData.max_staff}
                  onChange={(e) => setFormData({ ...formData, max_staff: e.target.value })}
                  placeholder="20"
                />
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="max_storage_gb">Max Storage (GB)</Label>
                <Input
                  id="max_storage_gb"
                  type="number"
                  value={formData.max_storage_gb}
                  onChange={(e) => setFormData({ ...formData, max_storage_gb: e.target.value })}
                  placeholder="5"
                />
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="base_countries">Base Countries (comma-separated)</Label>
              <Input
                id="base_countries"
                value={formData.base_countries}
                onChange={(e) => setFormData({ ...formData, base_countries: e.target.value })}
                placeholder="KE,UG,TZ,RW"
              />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="pricing_tiers">Country-Specific Pricing (JSON)</Label>
              <Textarea
                id="pricing_tiers"
                value={formData.pricing_tiers}
                onChange={(e) => setFormData({ ...formData, pricing_tiers: e.target.value })}
                placeholder='[{"country_code": "US", "price": 50, "currency": "USD"}]'
                rows={3}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Optional: Define different prices for specific countries
              </Box>
            </Box>
          </Box>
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
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="addon_name">Add-on Name</Label>
              <Input
                id="addon_name"
                value={addonFormData.name}
                onChange={(e) => setAddonFormData({ ...addonFormData, name: e.target.value })}
                placeholder="e.g., Extra Institution, SMS Bundle"
              />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="addon_description">Description</Label>
              <Textarea
                id="addon_description"
                value={addonFormData.description}
                onChange={(e) => setAddonFormData({ ...addonFormData, description: e.target.value })}
                placeholder="What does this add-on provide?"
              />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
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
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="addon_price">Price</Label>
                <Input
                  id="addon_price"
                  type="number"
                  value={addonFormData.base_price}
                  onChange={(e) => setAddonFormData({ ...addonFormData, base_price: e.target.value })}
                  placeholder="2000"
                />
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="addon_unit">Unit</Label>
                <Input
                  id="addon_unit"
                  value={addonFormData.unit}
                  onChange={(e) => setAddonFormData({ ...addonFormData, unit: e.target.value })}
                  placeholder="per_institution"
                />
              </Box>
            </Box>
          </Box>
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
