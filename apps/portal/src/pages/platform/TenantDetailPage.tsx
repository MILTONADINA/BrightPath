/**
 * Tenant Detail (Platform Admin)
 *
 * Real detail/action page for a single tenant. Reaches here from the platform
 * dashboard tenant rows. Reads the ?action= query param to auto-open the
 * relevant action (impersonate / suspend / reactivate) and drives them through
 * the existing real platform API client. Loading / empty / error states are all
 * honest — no fabricated data.
 */

import { useEffect, useState } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BusinessIcon from "@mui/icons-material/Business";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import BlockIcon from "@mui/icons-material/Block";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { useToast } from "@/hooks/useToast";
import {
  fetchTenantById,
  platformSuspendTenant,
  platformActivateTenant,
  fetchTenantPrincipalUser,
} from "@/lib/api/platform";
import { ImpersonateUserDialog } from "@/components/platform/ImpersonateUserDialog";

export default function TenantDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const action = searchParams.get("action");
  const [impersonateOpen, setImpersonateOpen] = useState(false);

  const { data: tenant, isLoading, error, refetch } = useQuery({
    queryKey: ["platform-tenant", id],
    queryFn: () => fetchTenantById(id),
    enabled: !!id,
  });

  const { data: principal, isLoading: principalLoading, error: principalError, refetch: refetchPrincipal } = useQuery({
    queryKey: ["platform-tenant-principal", id],
    queryFn: () => fetchTenantPrincipalUser(id),
    enabled: !!id,
  });

  const suspendMutation = useMutation({
    mutationFn: () => platformSuspendTenant(id),
    onSuccess: () => {
      toast({ title: "Tenant suspended" });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform-tenant", id] }),
        queryClient.invalidateQueries({ queryKey: ["tenants"] }),
      ]);
    },
    onError: () => toast({ title: "Failed to suspend tenant", variant: "destructive" }),
  });

  const activateMutation = useMutation({
    mutationFn: () => platformActivateTenant(id),
    onSuccess: () => {
      toast({ title: "Tenant reactivated" });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform-tenant", id] }),
        queryClient.invalidateQueries({ queryKey: ["tenants"] }),
      ]);
    },
    onError: () => toast({ title: "Failed to reactivate tenant", variant: "destructive" }),
  });

  // Drive the requested action from the ?action= query param exactly once.
  useEffect(() => {
    if (!tenant || !action) return;
    if (action === "impersonate") {
      setImpersonateOpen(true);
    } else if (action === "suspend") {
      suspendMutation.mutate();
    } else if (action === "reactivate") {
      activateMutation.mutate();
    }
    // Clear the param so a refresh/back doesn't re-fire the action.
    const next = new URLSearchParams(searchParams);
    next.delete("action");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenant, action]);

  if (isLoading || principalLoading) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "400px" }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  // INV-TRUTH-001: a principal read outage is not an unassigned principal and
  // must not disable impersonation while presenting that fallback as fact.
  const readError = error ?? principalError;
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load tenant"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetch(), refetchPrincipal()]); }}
      />
    );
  }

  if (!tenant) {
    return (
      <Box sx={{ textAlign: "center", py: 8, color: "text.secondary" }}>
        <BusinessIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.3 }} />
        <Box component="p">Tenant not found</Box>
        <Button variant="outline" sx={{ mt: 2 }} onClick={() => { void navigate("/platform-admin/tenants"); /* navigate result is handled by the router */ }}>
          Back to Tenants
        </Button>
      </Box>
    );
  }

  const isActive = tenant.status === "active" || tenant.status === "Active";

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <PageHeader title={tenant.name} description="Tenant details and platform actions" />
        <Button variant="ghost" onClick={() => { void navigate("/platform-admin/tenants"); /* navigate result is handled by the router */ }}>
          <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} /> Back
        </Button>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Overview</CardTitle>
          <CardDescription>Subscription and status</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "repeat(3, 1fr)" } }}>
            <Box>
              <Box component="p" sx={{ fontSize: "0.75rem", color: "text.secondary" }}>Status</Box>
              <Badge variant={isActive ? "default" : "destructive"}>
                {tenant.status || "unknown"}
              </Badge>
            </Box>
            <Box>
              <Box component="p" sx={{ fontSize: "0.75rem", color: "text.secondary" }}>Plan</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>{tenant.plan || tenant.subscription_tier || "Free"}</Box>
            </Box>
            <Box>
              <Box component="p" sx={{ fontSize: "0.75rem", color: "text.secondary" }}>Principal</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>{principal?.full_name || "—"}</Box>
            </Box>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Actions</CardTitle>
          <CardDescription>Manage this tenant</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5 }}>
            <Button
              variant="outline"
              onClick={() => setImpersonateOpen(true)}
              disabled={!principal?.id}
            >
              <ManageAccountsIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Impersonate Principal
            </Button>
            {isActive ? (
              <Button
                variant="destructive"
                onClick={() => suspendMutation.mutate()}
                disabled={suspendMutation.isPending}
              >
                <BlockIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Suspend Tenant
              </Button>
            ) : (
              <Button
                onClick={() => activateMutation.mutate()}
                disabled={activateMutation.isPending}
              >
                <CheckCircleIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Reactivate Tenant
              </Button>
            )}
          </Box>
          {!principal?.id && (
            <Box component="p" sx={{ fontSize: "0.75rem", color: "text.secondary", mt: 1.5 }}>
              No principal user is assigned to this tenant, so impersonation is unavailable.
            </Box>
          )}
        </CardContent>
      </Card>

      {principal?.id && (
        <ImpersonateUserDialog
          open={impersonateOpen}
          onClose={() => setImpersonateOpen(false)}
          targetUserId={principal.id}
          targetUserName={principal.full_name}
          targetTenantName={tenant.name}
        />
      )}
    </Box>
  );
}
