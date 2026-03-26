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
import Box from "@mui/material/Box";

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
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } ,  display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Box sx={{ flexDirection: { sm: 'row' }, gap: { sm: 2 } ,  display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2.5 }}>
          <Box sx={{ flex: 1 }}>
            <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Tenant Management</Box>
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>Manage all tenants and their configurations</Box>
          </Box>
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => setIsCreateDialogOpen(true)} sx={{ minHeight: { sm: '44px' }, flexShrink: 0 }}>
                <AddIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
                Create Tenant
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Tenant</DialogTitle>
                <DialogDescription>Add a new tenant to the system</DialogDescription>
              </DialogHeader>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="name">Tenant Name</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="ABC School"
                  />
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="subdomain">Subdomain (optional)</Label>
                  <Input
                    id="subdomain"
                    value={formData.subdomain}
                    onChange={(e) => setFormData({ ...formData, subdomain: e.target.value })}
                    placeholder="abc-school"
                  />
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Switch
                    id="active"
                    checked={formData.active}
                    onCheckedChange={(checked) => setFormData({ ...formData, active: checked })}
                  />
                  <Label htmlFor="active">Active</Label>
                </Box>
              </Box>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)} sx={{ minHeight: { sm: '44px' } }}>
                  Cancel
                </Button>
                <Button onClick={handleCreate} disabled={createTenant.isPending} sx={{ minHeight: { sm: '44px' } }}>
                  {createTenant.isPending && <CircularProgress sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 }, animation: 'spin 1s linear infinite' }} />}
                  Create
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Box>

        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: { sm: '1.25rem' } }}>All Tenants</CardTitle>
            <CardDescription sx={{ fontSize: { sm: '1rem' } }}>View and manage all tenants in the system</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Box sx={{ py: { sm: 6 } ,  display: 'flex', justifyContent: 'center', py: 8 }}>
                <CircularProgress sx={{ height: { sm: 32 }, width: { sm: 32 }, animation: 'spin 1s linear infinite', color: 'text.secondary' }} />
              </Box>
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
                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tenants?.map((tenant) => (
                    <TableRow key={tenant.id}>
                      <TableCell sx={{ fontWeight: 500 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <ApartmentIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          {tenant.name}
                        </Box>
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
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Box sx={{ gap: { sm: 1 } ,  display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(tenant)}
                            sx={{ minHeight: { sm: '36px' }, minWidth: { sm: '36px' } }}
                          >
                            <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openDeleteDialog(tenant)}
                            sx={{ minHeight: { sm: '36px' }, minWidth: { sm: '36px' } }}
                          >
                            <DeleteIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'error.main' }} />
                          </Button>
                        </Box>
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
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="edit-name">Tenant Name</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="edit-subdomain">Subdomain</Label>
                <Input
                  id="edit-subdomain"
                  value={formData.subdomain}
                  onChange={(e) => setFormData({ ...formData, subdomain: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Switch
                  id="edit-active"
                  checked={formData.active}
                  onCheckedChange={(checked) => setFormData({ ...formData, active: checked })}
                />
                <Label htmlFor="edit-active">Active</Label>
              </Box>
            </Box>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)} sx={{ minHeight: { sm: '44px' } }}>
                Cancel
              </Button>
              <Button onClick={handleEdit} disabled={updateTenant.isPending} sx={{ minHeight: { sm: '44px' } }}>
                {updateTenant.isPending && <CircularProgress sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 }, animation: 'spin 1s linear infinite' }} />}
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
              <AlertDialogCancel onClick={() => setIsDeleteDialogOpen(false)} sx={{ minHeight: { sm: '44px' } }}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} sx={{ bgcolor: 'error.main', color: 'error.contrastText', minHeight: { sm: '44px' }, '&:hover': { bgcolor: 'error.dark' } }}>
                {deleteTenant.isPending && <CircularProgress sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 }, animation: 'spin 1s linear infinite' }} />}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Box>
    </DashboardLayout>
  );
}
