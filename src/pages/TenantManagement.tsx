import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ApartmentIcon from "@mui/icons-material/Apartment";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useTenants, type Tenant } from "@/hooks/useTenants";
import { Switch } from "@/components/ui/switch";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

const COUNTRIES = [
  { code: "KE", name: "Kenya", currency: "KES" },
  { code: "NG", name: "Nigeria", currency: "NGN" },
  { code: "UG", name: "Uganda", currency: "UGX" },
  { code: "ZA", name: "South Africa", currency: "ZAR" },
  { code: "TZ", name: "Tanzania", currency: "TZS" },
  { code: "RW", name: "Rwanda", currency: "RWF" },
  { code: "GH", name: "Ghana", currency: "GHS" },
  { code: "ET", name: "Ethiopia", currency: "ETB" },
];

const TIERS = [
  { value: "free", label: "Free" },
  { value: "silver", label: "Silver" },
  { value: "gold", label: "Gold" },
  { value: "platinum", label: "Platinum" },
  { value: "diamond", label: "Diamond" },
  { value: "custom", label: "Custom" },
];

export default function TenantManagement() {
  const { tenants, isLoading, createTenant, updateTenant, deleteTenant } = useTenants();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);

  const [formData, setFormData] = useState<Omit<Tenant, "id" | "created_at" | "updated_at">>({
    name: "",
    organization_id: "",
    country_code: "KE",
    currency: "KES",
    tier: "free",
    active: true,
    subdomain: "",
    institution_level: "secondary",
    region: "af-south-1",
    custom_domain: null,
  });

  const handleCreate = async () => {
    await createTenant.mutateAsync(formData);
    setIsCreateDialogOpen(false);
    resetForm();
  };

  const handleEdit = async () => {
    if (!selectedTenant) return;
    await updateTenant.mutateAsync({
      id: selectedTenant.id,
      updates: formData,
    });
    setIsEditDialogOpen(false);
    resetForm();
  };

  const handleDelete = async () => {
    if (!selectedTenant) return;
    await deleteTenant.mutateAsync(selectedTenant.id);
    setIsDeleteDialogOpen(false);
    setSelectedTenant(null);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      organization_id: "",
      country_code: "KE",
      currency: "KES",
      tier: "free",
      active: true,
      subdomain: "",
      institution_level: "secondary",
      region: "af-south-1",
      custom_domain: null,
    });
    setSelectedTenant(null);
  };

  const openEditDialog = (tenant: Tenant) => {
    setSelectedTenant(tenant);
    setFormData({
      name: tenant.name,
      organization_id: tenant.organization_id,
      country_code: tenant.country_code,
      currency: tenant.currency,
      tier: tenant.tier,
      active: tenant.active,
      subdomain: tenant.subdomain || "",
      institution_level: tenant.institution_level,
      region: tenant.region,
      custom_domain: tenant.custom_domain,
    });
    setIsEditDialogOpen(true);
  };

  const openDeleteDialog = (tenant: Tenant) => {
    setSelectedTenant(tenant);
    setIsDeleteDialogOpen(true);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 sm:space-y-6">
        <div className="flex flex-col sm:flex-row items-start justify-between gap-5 sm:gap-4">
          <div className="flex-1">
            <h1 className="text-5xl sm:text-3xl font-bold">Tenant Management</h1>
            <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">Manage all tenants and their configurations</p>
          </div>
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => setIsCreateDialogOpen(true)} className="touch-manipulation min-h-[56px] sm:min-h-[44px] shrink-0">
                <AddIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
                Create Tenant
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Tenant</DialogTitle>
                <DialogDescription>Add a new tenant to the system</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Tenant Name</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="ABC School"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="country">Country</Label>
                    <Select
                      value={formData.country_code}
                      onValueChange={(value) => {
                        const country = COUNTRIES.find((c) => c.code === value);
                        setFormData({
                          ...formData,
                          country_code: value,
                          currency: country?.currency || "KES",
                        });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {COUNTRIES.map((country) => (
                          <SelectItem key={country.code} value={country.code}>
                            {country.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="tier">Tier</Label>
                    <Select
                      value={formData.tier}
                      onValueChange={(value: typeof formData.tier) => setFormData({ ...formData, tier: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TIERS.map((tier) => (
                          <SelectItem key={tier.value} value={tier.value}>
                            {tier.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="subdomain">Subdomain (optional)</Label>
                  <Input
                    id="subdomain"
                    value={formData.subdomain}
                    onChange={(e) => setFormData({ ...formData, subdomain: e.target.value })}
                    placeholder="abc-school"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="active"
                    checked={formData.active}
                    onCheckedChange={(checked) => setFormData({ ...formData, active: checked })}
                  />
                  <Label htmlFor="active">Active</Label>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)} className="touch-manipulation min-h-[56px] sm:min-h-[44px]">
                  Cancel
                </Button>
                <Button onClick={handleCreate} disabled={createTenant.isPending} className="touch-manipulation min-h-[56px] sm:min-h-[44px]">
                  {createTenant.isPending && <CircularProgress className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4 animate-spin" />}
                  Create
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl sm:text-xl">All Tenants</CardTitle>
            <CardDescription className="text-lg sm:text-base">View and manage all tenants in the system</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-16 sm:py-12">
                <CircularProgress className="h-12 w-12 sm:h-8 sm:w-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Country</TableHead>
                    <TableHead>Currency</TableHead>
                    <TableHead>Tier</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tenants?.map((tenant) => (
                    <TableRow key={tenant.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <ApartmentIcon className="h-4 w-4 text-muted-foreground" />
                          {tenant.name}
                        </div>
                      </TableCell>
                      <TableCell>{tenant.country_code}</TableCell>
                      <TableCell>{tenant.currency}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{tenant.tier}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={tenant.active ? "default" : "secondary"}>
                          {tenant.active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(tenant.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-3 sm:gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(tenant)}
                            className="touch-manipulation min-h-[48px] min-w-[48px] sm:min-h-[36px] sm:min-w-[36px]"
                          >
                            <EditIcon className="h-6 w-6 sm:h-4 sm:w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openDeleteDialog(tenant)}
                            className="touch-manipulation min-h-[48px] min-w-[48px] sm:min-h-[36px] sm:min-w-[36px]"
                          >
                            <DeleteIcon className="h-6 w-6 sm:h-4 sm:w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Edit Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Tenant</DialogTitle>
              <DialogDescription>Update tenant information</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">Tenant Name</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-country">Country</Label>
                  <Select
                    value={formData.country_code}
                    onValueChange={(value) => {
                      const country = COUNTRIES.find((c) => c.code === value);
                      setFormData({
                        ...formData,
                        country_code: value,
                        currency: country?.currency || "KES",
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {COUNTRIES.map((country) => (
                        <SelectItem key={country.code} value={country.code}>
                          {country.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-tier">Tier</Label>
                    <Select
                      value={formData.tier}
                      onValueChange={(value: typeof formData.tier) => setFormData({ ...formData, tier: value })}
                    >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TIERS.map((tier) => (
                        <SelectItem key={tier.value} value={tier.value}>
                          {tier.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-subdomain">Subdomain</Label>
                <Input
                  id="edit-subdomain"
                  value={formData.subdomain}
                  onChange={(e) => setFormData({ ...formData, subdomain: e.target.value })}
                />
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="edit-active"
                  checked={formData.active}
                  onCheckedChange={(checked) => setFormData({ ...formData, active: checked })}
                />
                <Label htmlFor="edit-active">Active</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)} className="touch-manipulation min-h-[56px] sm:min-h-[44px]">
                Cancel
              </Button>
              <Button onClick={handleEdit} disabled={updateTenant.isPending} className="touch-manipulation min-h-[56px] sm:min-h-[44px]">
                {updateTenant.isPending && <CircularProgress className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4 animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Dialog */}
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete the tenant "{selectedTenant?.name}". This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setIsDeleteDialogOpen(false)} className="touch-manipulation min-h-[56px] sm:min-h-[44px]">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90 touch-manipulation min-h-[56px] sm:min-h-[44px]">
                {deleteTenant.isPending && <CircularProgress className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4 animate-spin" />}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}
