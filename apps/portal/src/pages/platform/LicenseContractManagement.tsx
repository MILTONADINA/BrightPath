/**
 * License & Contract Management
 * Platform Admin - Track enterprise contracts, renewal dates, SLAs
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import { IconButton, Tooltip } from "@mui/material";
import WarningIcon from "@mui/icons-material/Warning";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { format, differenceInDays } from "date-fns";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";

import Box from "@mui/material/Box";
import { ContractEditDialog } from "./ContractEditDialog";
import { formatDbDate } from "@/lib/db-calendar-date";
import { formatCurrency } from "@/lib/utils";

interface Contract {
  id: string;
  tenant_id: string;
  tenant_name: string;
  contract_number: string;
  type: "standard" | "enterprise" | "custom";
  start_date: string;
  end_date: string;
  value: number;
  currency?: string;
  payment_terms: string;
  sla_level: "basic" | "premium" | "enterprise";
  status: "active" | "expiring" | "expired" | "pending";
  notes?: string;
  auto_renew: boolean;
}

export default function LicenseContractManagement() {

  const { toast, } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Contract | null>(null);

  // Use hooks instead of inline Supabase calls
  const { data: savedContracts, isLoading, error, } = usePlatformSettingsValue<Contract[]>("contracts");
  const saveMutation = useSavePlatformSettingsValue();

  // No fabricated fallback — an empty store renders an honest empty table.
  const contracts = savedContracts ?? [];

  const handleSave = (contract: Contract) => {
    const isNew = !contracts.find(c => c.id === contract.id);
    const updated = isNew ? [...contracts, contract] : contracts.map(c => c.id === contract.id ? contract : c);
    
    saveMutation.mutate({ key: "contracts", value: updated }, {
      onSuccess: () => {
        toast({ title: "Contract saved" });
        setDialogOpen(false);
        setEditing(null);
      },
    });
  };

  const handleNew = () => {
    setEditing({
      id: `contract-${Date.now()}`,
      tenant_id: "",
      tenant_name: "",
      contract_number: `ENT-${format(new Date(), "yyyyMMdd-HHmmss")}`,
      type: "standard",
      // justified: platform control-plane contract default; the row has no tenant context.
      start_date: format(new Date(), "yyyy-MM-dd"),
      // justified: same platform control-plane default; no tenant context.
      end_date: format(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), "yyyy-MM-dd"),
      value: 0,
      currency: "",
      payment_terms: "Monthly",
      sla_level: "basic",
      status: "active",
      auto_renew: false,
    });
    setDialogOpen(true);
  };

  const getDaysRemaining = (endDate: string) => {
    return differenceInDays(new Date(endDate), new Date());
  };

  const getStatusBadge = (contract: Contract) => {
    const days = getDaysRemaining(contract.end_date);
    if (days < 0) return <Badge variant="destructive">Expired</Badge>;
    if (days <= 30) return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Expiring ({days}d)</Badge>;
    return <Badge variant="default">Active</Badge>;
  };

  const activeCount = contracts?.filter(c => getDaysRemaining(c.end_date) > 30).length || 0;
  const expiringCount = contracts?.filter(c => {
    const days = getDaysRemaining(c.end_date);
    return days > 0 && days <= 30;
  }).length || 0;
  const totalValue = contracts?.reduce((sum, c) => sum + c.value, 0) || 0;
  const currencies = new Set(
    contracts.map((contract) => contract.currency?.trim().toUpperCase()).filter(Boolean),
  );
  const aggregateCurrency =
    contracts.length > 0 && currencies.size === 1 &&
    contracts.every((contract) => Boolean(contract.currency?.trim()))
      ? [...currencies][0]
      : null;
  const displayValue = (value: number, currency?: string) => {
    const normalized = currency?.trim().toUpperCase();
    return normalized && /^[A-Z]{3}$/.test(normalized)
      ? formatCurrency(value, normalized)
      : "Currency unavailable";
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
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
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Contracts &amp; Licenses</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Track enterprise contracts and renewals
            </Box>
          </div>
          <Button onClick={handleNew}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Contract
          </Button>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Contracts</CardTitle>
              <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{contracts?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activeCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Expiring Soon</CardTitle>
              <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{expiringCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Value</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {aggregateCurrency ? displayValue(totalValue, aggregateCurrency) :
                  contracts.length > 0 ? "Multiple or unknown currencies" : "—"}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Contracts Table */}
        <Card>
          <CardHeader>
            <CardTitle>Contracts</CardTitle>
          </CardHeader>
          <CardContent>
            {contracts.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.3 }} />
                <Box component="p">No contracts yet</Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>Add an enterprise contract to start tracking renewals.</Box>
              </Box>
            ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Contract #</TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>SLA</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contracts.map((contract) => (
                  <TableRow key={contract.id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{contract.contract_number}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{contract.tenant_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>{contract.type}</Badge>
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>
                      <div>{formatDbDate(contract.start_date, "MMM d, yyyy")}</div>
                      <Box sx={{ color: 'text.secondary' }}>to {formatDbDate(contract.end_date, "MMM d, yyyy")}</Box>
                    </TableCell>
                    <TableCell>{displayValue(contract.value, contract.currency)}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" sx={{ textTransform: 'capitalize' }}>{contract.sla_level}</Badge>
                    </TableCell>
                    <TableCell>{getStatusBadge(contract)}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Tooltip title="Edit Contract">
                        <IconButton
                          size="small"
                          onClick={() => { setEditing(contract); setDialogOpen(true); }}
                          aria-label={`Edit contract ${contract.contract_number}`}
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            )}
          </CardContent>
        </Card>

        {/* Edit Dialog */}
        <ContractEditDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          editing={editing}
          setEditing={setEditing}
          onSave={handleSave}
        />
      </Box>
    </DashboardLayout>
  );
}
