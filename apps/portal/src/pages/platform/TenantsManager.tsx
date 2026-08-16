/**
 * Tenants Manager
 * Platform admin interface to manage tenants/schools
 */

import { IconButton, Tooltip } from "@mui/material";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import BusinessIcon from "@mui/icons-material/Business";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { backendApi } from "@/lib/api/backendApi";

import { useTenants } from "@/hooks/useTenants";
import { format } from "date-fns";

import Box from "@mui/material/Box";

interface Tenant { id: string; name: string; subdomain?: string; tier?: string; institution_level?: string; active?: boolean; country_code?: string; created_at: string }

export default function TenantsManager() {
  const { tenants, isLoading, error } = useTenants();
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [confirmationName, setConfirmationName] = useState("");
  const queryClient = useQueryClient();
  const decommissionTenant = useMutation({
    mutationFn: async (tenantId: string) => {
      await backendApi.patch(`/platform/tenants/${tenantId}`, { status: "suspended" });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["tenants"] });
      setSelectedTenant(null);
      setConfirmationName("");
    },
  });

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedTenants = (tenants || []) as Tenant[];
  const activeTenants = typedTenants.filter(t => t.active);
  const tierCounts = typedTenants.reduce((acc: Record<string, number>, t) => { acc[t.tier || "free"] = (acc[t.tier || "free"] || 0) + 1; return acc; }, {});

  const tierColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { free: "outline", gold: "warning", silver: "outline", platinum: "secondary", diamond: "secondary", custom: "success" };
  const levelColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { primary: "secondary", secondary: "success", tvet: "warning", university: "secondary" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Tenants" description="Platform tenant management" />

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Tenants</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedTenants.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activeTenants.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Gold+</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{(tierCounts.gold || 0) + (tierCounts.platinum || 0) + (tierCounts.diamond || 0)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Free</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{tierCounts.free || 0}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Tenants</CardTitle><CardDescription>{typedTenants.length} tenants</CardDescription></CardHeader>
        <CardContent>
          {typedTenants.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Subdomain</TableHead><TableHead sx={{ textAlign: 'center' }}>Tier</TableHead><TableHead sx={{ textAlign: 'center' }}>Level</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead><TableHead>Created</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTenants.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{t.name}</TableCell>
                    <TableCell>{t.subdomain || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={tierColors[t.tier || "free"] || "outline"}>{t.tier || "free"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={levelColors[t.institution_level || ""] || "outline"}>{t.institution_level || "-"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{t.active ? <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main', display: 'inline' }} /> : <CancelIcon sx={{ height: 20, width: 20, color: 'error.main', display: 'inline' }} />}</TableCell>
                    <TableCell>{format(new Date(t.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Tooltip title="Decommission Tenant">
                        <IconButton
                          size="small"
                          aria-label={`Decommission ${t.name}`}
                          onClick={() => { setSelectedTenant(t); setConfirmationName(""); }}
                          color="error"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No tenants</p></Box>)}
        </CardContent>
      </Card>

      <Dialog open={!!selectedTenant} onOpenChange={(open) => { if (!open) setSelectedTenant(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decommission tenant</DialogTitle>
            <DialogDescription>
              This suspends access without deleting tenant data. Type <strong>{selectedTenant?.name}</strong> to confirm.
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="tenant-confirmation-name">Tenant name</Label>
            <Input
              id="tenant-confirmation-name"
              value={confirmationName}
              onChange={(event) => setConfirmationName(event.target.value)}
              autoComplete="off"
            />
          </Box>
          {decommissionTenant.error && (
            <Box role="alert" sx={{ color: "error.main", fontSize: "0.875rem" }}>
              Failed to decommission tenant. Please retry.
            </Box>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedTenant(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={confirmationName !== selectedTenant?.name || decommissionTenant.isPending}
              onClick={() => selectedTenant && decommissionTenant.mutate(selectedTenant.id)}
            >
              Decommission
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
