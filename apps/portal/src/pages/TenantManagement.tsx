import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ApartmentIcon from "@mui/icons-material/Apartment";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/shared/ErrorState";
import { useTenants, type Tenant } from "@/hooks/useTenants";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import Box from "@mui/material/Box";
import { CreateTenantDialog, EditTenantDialog, type TenantFormData } from "./TenantFormDialog";

export default function TenantManagement() {
  const { tenants, isLoading, error, refetch, createTenant, updateTenant, deleteTenant } = useTenants();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);

  const [formData, setFormData] = useState<TenantFormData>({
    name: "", organization_id: "", country_code: "KE", currency: "KES", tier: "free", active: true, subdomain: "", institution_level: "secondary", region: "af-south-1", custom_domain: null,
  });

  const resetForm = () => {
    setFormData({ name: "", organization_id: "", country_code: "KE", currency: "KES", tier: "free", active: true, subdomain: "", institution_level: "secondary", region: "af-south-1", custom_domain: null });
    setSelectedTenant(null);
  };

  const handleCreate = async () => {
    try {
      await createTenant.mutateAsync(formData);
      setIsCreateDialogOpen(false);
      resetForm();
    } catch {
      // useTenants create mutation onError already toasts the failure; keep the dialog open
    }
  };
  const handleEdit = async () => {
    try {
      if (!selectedTenant) return;
      await updateTenant.mutateAsync({ id: selectedTenant.id, updates: formData });
      setIsEditDialogOpen(false);
      resetForm();
    } catch {
      // useTenants update mutation onError already toasts the failure; keep the dialog open
    }
  };
  const handleDelete = async () => {
    try {
      if (!selectedTenant) return;
      await deleteTenant.mutateAsync(selectedTenant.id);
      setIsDeleteDialogOpen(false);
      setSelectedTenant(null);
    } catch {
      // useTenants delete mutation onError already toasts the failure; keep the dialog open
    }
  };

  const openEditDialog = (tenant: Tenant) => {
    setSelectedTenant(tenant);
    setFormData({ name: tenant.name, organization_id: tenant.organization_id, country_code: tenant.country_code, currency: tenant.currency, tier: tenant.tier, active: tenant.active, subdomain: tenant.subdomain || "", institution_level: tenant.institution_level, region: tenant.region, custom_domain: tenant.custom_domain });
    setIsEditDialogOpen(true);
  };

  const openDeleteDialog = (tenant: Tenant) => { setSelectedTenant(tenant); setIsDeleteDialogOpen(true); };

  // INV-TRUTH-001: a failed platform read is not an empty "All Tenants" table.
  if (error) {
    return (
      <DashboardLayout>
        <ErrorState
          error={error}
          title="Failed to load tenants"
          message="Tenant data is unavailable. Please try again."
          retry={() => void refetch()}
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 4, sm: 3 } }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'flex-start', justifyContent: 'space-between', gap: { xs: 2.5, sm: 2 } }}>
          <Box sx={{ flex: 1 }}>
            <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Tenant Management</Box>
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>Manage all tenants and their configurations</Box>
          </Box>
          <CreateTenantDialog
            open={isCreateDialogOpen}
            onOpenChange={setIsCreateDialogOpen}
            formData={formData}
            onChange={setFormData}
            onCreate={() => { void handleCreate(); /* handleCreate catches its own errors */ }}
            isPending={createTenant.isPending}
            trigger={
              <Button onClick={() => setIsCreateDialogOpen(true)} sx={{ minHeight: { sm: '44px' }, flexShrink: 0 }}>
                <AddIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
                Create Tenant
              </Button>
            }
          />
        </Box>

        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: { sm: '1.25rem' } }}>All Tenants</CardTitle>
            <CardDescription sx={{ fontSize: { sm: '1rem' } }}>View and manage all tenants in the system</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: { xs: 8, sm: 6 } }}>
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
                      <TableCell><Badge variant="outline">{tenant.tier}</Badge></TableCell>
                      <TableCell><Badge variant={tenant.active ? "default" : "secondary"}>{tenant.active ? "Active" : "Inactive"}</Badge></TableCell>
                      <TableCell>{new Date(tenant.created_at).toLocaleDateString()}</TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: { xs: 1.5, sm: 1 } }}>
                          <Button variant="ghost" size="sm" onClick={() => openEditDialog(tenant)} aria-label={`Edit ${tenant.name}`} sx={{ minHeight: { sm: '36px' }, minWidth: { sm: '36px' } }}>
                            <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => openDeleteDialog(tenant)} aria-label={`Delete ${tenant.name}`} sx={{ minHeight: { sm: '36px' }, minWidth: { sm: '36px' } }}>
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

        <EditTenantDialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen} formData={formData} onChange={setFormData} onEdit={() => { void handleEdit(); /* handleEdit catches its own errors */ }} isPending={updateTenant.isPending} />

        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>This will permanently delete the tenant "{selectedTenant?.name}". This action cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setIsDeleteDialogOpen(false)} sx={{ minHeight: { sm: '44px' } }}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => { void handleDelete(); /* handleDelete catches its own errors */ }} sx={{ bgcolor: 'error.main', color: 'error.contrastText', minHeight: { sm: '44px' }, '&:hover': { bgcolor: 'error.dark' } }}>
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
