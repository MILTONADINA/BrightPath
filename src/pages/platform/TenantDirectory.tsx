/**
 * Tenant Directory
 * Platform Console - View all tenants
 * Business metrics only - no PII
 */

import { useState } from "react";
import BlockIcon from "@mui/icons-material/Block";
import BusinessIcon from "@mui/icons-material/Business";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import PeopleIcon from "@mui/icons-material/People";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ImpersonateUserDialog } from "@/components/platform/ImpersonateUserDialog";
import { formatDistanceToNow } from "date-fns";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useToast } from "@/hooks/useToast";
import { TenantSubscriptionManager } from "@/components/platform/TenantSubscriptionManager";
import Box from "@mui/material/Box";
import {
  fetchTenantDirectoryList,
  fetchTenantRegistryList,
  platformSuspendTenant,
  platformActivateTenant,
  fetchTenantPrincipalUser,
  type TenantDirectoryItem,
} from "@/lib/api/platform";

export default function TenantDirectory() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedTenant, setSelectedTenant] = useState<TenantDirectoryItem | null>(null);
  const [subscriptionDialogOpen, setSubscriptionDialogOpen] = useState(false);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [impersonateDialogOpen, setImpersonateDialogOpen] = useState(false);
  const [selectedUserForImpersonation, setSelectedUserForImpersonation] = useState<{
    id: string;
    name: string;
    tenantName: string;
  } | null>(null);

  const { data: tenants, isLoading } = useQuery({
    queryKey: ["platform-tenants"],
    queryFn: () => fetchTenantDirectoryList(),
  });

  const { data: registry } = useQuery({
    queryKey: ["platform-registry"],
    queryFn: async () => {
      const data = await fetchTenantRegistryList();
      return data.map(tenant => ({
        id: tenant.id,
        schema_name: `tenant_${tenant.id.replace(/-/g, '_')}`,
        isolation_type: "row_level_security" as const,
        created_at: tenant.created_at,
        name: tenant.name,
      }));
    },
  });

  const _getIsolationType = (tenantId: string) => {
    const reg = registry?.find((r) => r.id === tenantId);
    return reg?.isolation_type || "shared";
  };

  const suspendTenant = useMutation({
    mutationFn: (tenantId: string) => platformSuspendTenant(tenantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-tenants"] });
      toast({
        title: "Tenant suspended",
        description: "The tenant has been suspended successfully",
      });
      setSuspendDialogOpen(false);
      setSelectedTenant(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to suspend tenant",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const activateTenant = useMutation({
    mutationFn: (tenantId: string) => platformActivateTenant(tenantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-tenants"] });
      toast({
        title: "Tenant activated",
        description: "The tenant has been activated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to activate tenant",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleViewDetails = (tenant: TenantDirectoryItem) => {
    setSelectedTenant(tenant);
    setDetailsDialogOpen(true);
  };

  const handleManageSubscription = (tenant: TenantDirectoryItem) => {
    setSelectedTenant(tenant);
    setSubscriptionDialogOpen(true);
  };

  const handleSuspend = (tenant: TenantDirectoryItem) => {
    setSelectedTenant(tenant);
    setSuspendDialogOpen(true);
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Tenant Directory</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>Manage all institutions on the platform</Box>
      </div>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Tenants</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{tenants?.length || 0}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Tenants</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{tenants?.length || 0}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>This Month</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {
                tenants?.filter(
                  (t) =>
                    new Date(t.created_at) >
                    new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
                ).length || 0
              }
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>All Tenants</CardTitle>
          <CardDescription>View and manage tenant accounts</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Level</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenants?.map((tenant) => (
                <TableRow key={tenant.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{tenant.name}</TableCell>
                  <TableCell sx={{ textTransform: 'capitalize' }}>{tenant.institution_level}</TableCell>
                  <TableCell>{tenant.country_code}</TableCell>
                  <TableCell>{tenant.currency}</TableCell>
                  <TableCell>
                    <Badge variant={tenant.active === false ? "destructive" : "default"}>
                      {tenant.active === false ? "Suspended" : "Active"}
                    </Badge>
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {formatDistanceToNow(new Date(tenant.created_at), { addSuffix: true })}
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreHorizIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => handleViewDetails(tenant)}>
                          <VisibilityIcon sx={{ mr: 1, height: 16, width: 16 }} />
                          View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleManageSubscription(tenant)}>
                          <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />
                          Manage Subscription
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={async () => {
                            const principal = await fetchTenantPrincipalUser(tenant.id);

                            if (principal) {
                              setSelectedUserForImpersonation({
                                id: principal.id,
                                name: principal.full_name,
                                tenantName: tenant.name || "Unknown",
                              });
                              setImpersonateDialogOpen(true);
                            } else {
                              toast({
                                title: "No principal found",
                                description: "This tenant doesn't have a principal user to impersonate.",
                                variant: "destructive",
                              });
                            }
                          }}
                        >
                          <ManageAccountsIcon sx={{ mr: 1, height: 16, width: 16 }} />
                          Impersonate User
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {tenant.active !== false ? (
                          <DropdownMenuItem onClick={() => handleSuspend(tenant)}>
                            <BlockIcon sx={{ mr: 1, height: 16, width: 16 }} />
                            Suspend Tenant
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem onClick={() => activateTenant.mutate(tenant.id)}>
                            <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                            Activate Tenant
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Tenant Details Dialog */}
      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <DialogContent sx={{ maxWidth: '2xl' }}>
          <DialogHeader>
            <DialogTitle>Tenant Details</DialogTitle>
            <DialogDescription>
              Detailed information about {selectedTenant?.name}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <div>
                <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Tenant ID</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{selectedTenant?.id}</Box>
              </div>
              <div>
                <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Institution Level</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textTransform: 'capitalize' }}>{selectedTenant?.institution_level}</Box>
              </div>
              <div>
                <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Country</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{selectedTenant?.country_code}</Box>
              </div>
              <div>
                <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Currency</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{selectedTenant?.currency}</Box>
              </div>
              <div>
                <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Created</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {selectedTenant?.created_at && new Date(selectedTenant.created_at).toLocaleString()}
                </Box>
              </div>
              <div>
                <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</Label>
                <Badge variant={selectedTenant?.active === false ? "destructive" : "default"}>
                  {selectedTenant?.active === false ? "Suspended" : "Active"}
                </Badge>
              </div>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>

      {/* Subscription Management Dialog */}
      <Dialog open={subscriptionDialogOpen} onOpenChange={setSubscriptionDialogOpen}>
        <DialogContent sx={{ maxWidth: '2xl', maxHeight: '80vh', overflowY: 'auto' }}>
          <DialogHeader>
            <DialogTitle>Manage Subscription</DialogTitle>
            <DialogDescription>
              Manage subscription for {selectedTenant?.name}
            </DialogDescription>
          </DialogHeader>
          {selectedTenant && (
            <TenantSubscriptionManager
              tenantId={selectedTenant.id}
              tenantName={selectedTenant.name}
              onClose={() => setSubscriptionDialogOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Suspend Confirmation Dialog */}
      <Dialog open={suspendDialogOpen} onOpenChange={setSuspendDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suspend Tenant</DialogTitle>
            <DialogDescription>
              Are you sure you want to suspend {selectedTenant?.name}? This will prevent all users from accessing the system.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSuspendDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => selectedTenant && suspendTenant.mutate(selectedTenant.id)}
              disabled={suspendTenant.isPending}
            >
              {suspendTenant.isPending && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
              Suspend
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Impersonate User Dialog */}
      {selectedUserForImpersonation && (
        <ImpersonateUserDialog
          open={impersonateDialogOpen}
          onClose={() => {
            setImpersonateDialogOpen(false);
            setSelectedUserForImpersonation(null);
          }}
          targetUserId={selectedUserForImpersonation.id}
          targetUserName={selectedUserForImpersonation.name}
          targetTenantName={selectedUserForImpersonation.tenantName}
          onImpersonate={() => {
            setImpersonateDialogOpen(false);
            setSelectedUserForImpersonation(null);
          }}
        />
      )}
    </Box>
    </DashboardLayout>
  );
}
