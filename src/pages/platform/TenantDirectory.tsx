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
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import PeopleIcon from "@mui/icons-material/People";
import SettingsIcon from "@mui/icons-material/Settings";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ImpersonateUserDialog } from "@/components/platform/ImpersonateUserDialog";
import { formatDistanceToNow } from "date-fns";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TenantSubscriptionManager } from "@/components/platform/TenantSubscriptionManager";

export default function TenantDirectory() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedTenant, setSelectedTenant] = useState<{
    id: string;
    name: string | null;
    country_code: string | null;
    currency: string | null;
    institution_level: string | null;
    created_at: string;
    active?: boolean | null;
  } | null>(null);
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
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select("id, name, country_code, currency, institution_level, created_at, active")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as Array<{
        id: string;
        name: string | null;
        country_code: string | null;
        currency: string | null;
        institution_level: string | null;
        created_at: string;
        active?: boolean | null;
      }>;
    },
  });

  // Get registry info for isolation type
  interface TenantRegistryEntry {
    id: string;
    schema_name: string;
    isolation_type: string;
    created_at: string;
    name?: string;
    status?: string;
  }

  const { data: registry } = useQuery<TenantRegistryEntry[]>({
    queryKey: ["platform-registry"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select("id, name, status, created_at, organization_id")
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Transform to match expected interface
      return (data?.map(tenant => ({
        id: tenant.id,
        schema_name: `tenant_${tenant.id.replace(/-/g, '_')}`,
        isolation_type: "row_level_security" as const,
        created_at: tenant.created_at,
        name: tenant.name,
        status: tenant.status,
      })) || []) as TenantRegistryEntry[];
    },
  });

  const getIsolationType = (tenantId: string) => {
    const reg = registry?.find((r) => r.id === tenantId);
    return (reg?.isolation_type as string | undefined) || "shared";
  };

  // Suspend tenant mutation
  const suspendTenant = useMutation({
    mutationFn: async (tenantId: string) => {
      const { error } = await supabase
        .from("tenants")
        .update({ active: false, suspended_at: new Date().toISOString() })
        .eq("id", tenantId);

      if (error) throw error;
    },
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

  // Activate tenant mutation
  const activateTenant = useMutation({
    mutationFn: async (tenantId: string) => {
      const { error } = await supabase
        .from("tenants")
        .update({ active: true, suspended_at: null })
        .eq("id", tenantId);

      if (error) throw error;
    },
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

  const handleViewDetails = (tenant: unknown) => {
    setSelectedTenant(tenant);
    setDetailsDialogOpen(true);
  };

  const handleManageSubscription = (tenant: unknown) => {
    setSelectedTenant(tenant);
    setSubscriptionDialogOpen(true);
  };

  const handleSuspend = (tenant: unknown) => {
    setSelectedTenant(tenant);
    setSuspendDialogOpen(true);
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Tenant Directory</h1>
        <p className="text-muted-foreground">Manage all institutions on the platform</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Tenants</CardTitle>
            <BusinessIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tenants?.length || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Tenants</CardTitle>
            <PeopleIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tenants?.length || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">This Month</CardTitle>
            <CalendarTodayIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {
                tenants?.filter(
                  (t) =>
                    new Date(t.created_at) >
                    new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
                ).length || 0
              }
            </div>
          </CardContent>
        </Card>
      </div>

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
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenants?.map((tenant) => (
                <TableRow key={tenant.id}>
                  <TableCell className="font-medium">{tenant.name}</TableCell>
                  <TableCell className="capitalize">{tenant.institution_level}</TableCell>
                  <TableCell>{tenant.country_code}</TableCell>
                  <TableCell>{tenant.currency}</TableCell>
                  <TableCell>
                    <Badge variant={tenant.active === false ? "destructive" : "default"}>
                      {tenant.active === false ? "Suspended" : "Active"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDistanceToNow(new Date(tenant.created_at), { addSuffix: true })}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreHorizIcon className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => handleViewDetails(tenant)}>
                          <VisibilityIcon className="mr-2 h-4 w-4" />
                          View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleManageSubscription(tenant)}>
                          <CreditCardIcon className="mr-2 h-4 w-4" />
                          Manage Subscription
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={async () => {
                            // Get principal user for this tenant
                            const { data: principal } = await supabase
                              .from("profiles")
                              .select("id, full_name")
                              .eq("tenant_id", tenant.id)
                              .eq("role", "principal")
                              .limit(1)
                              .maybeSingle();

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
                          <ManageAccountsIcon className="mr-2 h-4 w-4" />
                          Impersonate User
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {tenant.active !== false ? (
                          <DropdownMenuItem onClick={() => handleSuspend(tenant)}>
                            <BlockIcon className="mr-2 h-4 w-4" />
                            Suspend Tenant
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem onClick={() => activateTenant.mutate(tenant.id)}>
                            <CheckCircleIcon className="mr-2 h-4 w-4" />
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
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Tenant Details</DialogTitle>
            <DialogDescription>
              Detailed information about {selectedTenant?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-medium">Tenant ID</Label>
                <p className="text-sm text-muted-foreground">{selectedTenant?.id}</p>
              </div>
              <div>
                <Label className="text-sm font-medium">Institution Level</Label>
                <p className="text-sm text-muted-foreground capitalize">{selectedTenant?.institution_level}</p>
              </div>
              <div>
                <Label className="text-sm font-medium">Country</Label>
                <p className="text-sm text-muted-foreground">{selectedTenant?.country_code}</p>
              </div>
              <div>
                <Label className="text-sm font-medium">Currency</Label>
                <p className="text-sm text-muted-foreground">{selectedTenant?.currency}</p>
              </div>
              <div>
                <Label className="text-sm font-medium">Created</Label>
                <p className="text-sm text-muted-foreground">
                  {selectedTenant?.created_at && new Date(selectedTenant.created_at).toLocaleString()}
                </p>
              </div>
              <div>
                <Label className="text-sm font-medium">Status</Label>
                <Badge variant={selectedTenant?.active === false ? "destructive" : "default"}>
                  {selectedTenant?.active === false ? "Suspended" : "Active"}
                </Badge>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Subscription Management Dialog */}
      <Dialog open={subscriptionDialogOpen} onOpenChange={setSubscriptionDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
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
              {suspendTenant.isPending && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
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
    </div>
    </DashboardLayout>
  );
}
