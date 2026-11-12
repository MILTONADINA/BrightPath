/**
 * Tenant Detail (Platform Admin)
 *
 * Real detail/action page for a single tenant. Reaches here from the platform
 * dashboard tenant rows. Reads the ?action= query param to auto-open the
 * relevant action. Impersonation opens here; suspend/reactivate route to the
 * feature 36 restriction screen (FR-022: restrict and lift are separately
 * catalogued operations, never a status PATCH, and never fired by a URL). Loading / empty / error states are all
 * honest — no fabricated data.
 */

import { useEffect, useState } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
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
import {
  fetchTenantById,
  fetchTenantPrincipalUser,
} from "@/lib/api/platform";
import { ImpersonateUserDialog } from "@/components/platform/ImpersonateUserDialog";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import { tenantLifecyclePath, tenantRestrictionPath } from "./tenantLifecycleLinks";

export default function TenantDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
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

  // Drive the requested action from the ?action= query param exactly once.
  useEffect(() => {
    if (!tenant || !action) return;
    if (action === "impersonate") {
      setImpersonateOpen(true);
    } else if (action === "suspend" || action === "reactivate") {
      // Navigation only: the restriction screen asks for reason, effective
      // time and confirmation before anything is written.
      void navigate(tenantRestrictionPath(id), { replace: true });
      return;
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
            <Button variant="outline" onClick={() => { void navigate(tenantLifecyclePath(id)); }}>
              <CreditCardIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Subscription &amp; lifecycle
            </Button>
            <Button
              variant={isActive ? "destructive" : "default"}
              onClick={() => { void navigate(tenantRestrictionPath(id)); }}
            >
              {isActive
                ? <BlockIcon sx={{ height: 16, width: 16, mr: 1 }} />
                : <CheckCircleIcon sx={{ height: 16, width: 16, mr: 1 }} />}
              {isActive ? "Restrict Tenant" : "Lift Restriction"}
            </Button>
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
