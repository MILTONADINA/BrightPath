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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { format, differenceInDays } from "date-fns";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Contract {
  id: string;
  tenant_id: string;
  tenant_name: string;
  contract_number: string;
  type: "standard" | "enterprise" | "custom";
  start_date: string;
  end_date: string;
  value: number;
  payment_terms: string;
  sla_level: "basic" | "premium" | "enterprise";
  status: "active" | "expiring" | "expired" | "pending";
  notes?: string;
  auto_renew: boolean;
}

const DEFAULT_CONTRACTS: Contract[] = [
  {
    id: "contract-1",
    tenant_id: "tenant-1",
    tenant_name: "Springfield University",
    contract_number: "ENT-2026-001",
    type: "enterprise",
    start_date: "2025-01-01",
    end_date: "2026-12-31",
    value: 2400000,
    payment_terms: "Annual upfront",
    sla_level: "enterprise",
    status: "active",
    auto_renew: true,
  },
];

export default function LicenseContractManagement() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Contract | null>(null);

  // Use hooks instead of inline Supabase calls
  const { data: savedContracts, isLoading, error: savedContractsError } = usePlatformSettingsValue<Contract[]>("contracts");
  const saveMutation = useSavePlatformSettingsValue();

  const contracts = savedContracts || DEFAULT_CONTRACTS;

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
      contract_number: `ENT-2026-${String(Math.floor(Math.random() * 999)).padStart(3, "0")}`,
      type: "standard",
      start_date: format(new Date(), "yyyy-MM-dd"),
      end_date: format(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), "yyyy-MM-dd"),
      value: 0,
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

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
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
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Contracts & Licenses</Box>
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
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>KES {(totalValue / 1000000).toFixed(1)}M</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Contracts Table */}
        <Card>
          <CardHeader>
            <CardTitle>Contracts</CardTitle>
          </CardHeader>
          <CardContent>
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
                {contracts?.map((contract) => (
                  <TableRow key={contract.id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{contract.contract_number}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{contract.tenant_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>{contract.type}</Badge>
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>
                      <div>{format(new Date(contract.start_date), "MMM d, yyyy")}</div>
                      <Box sx={{ color: 'text.secondary' }}>to {format(new Date(contract.end_date), "MMM d, yyyy")}</Box>
                    </TableCell>
                    <TableCell>KES {contract.value.toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" sx={{ textTransform: 'capitalize' }}>{contract.sla_level}</Badge>
                    </TableCell>
                    <TableCell>{getStatusBadge(contract)}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Tooltip title="Edit Contract">
                        <IconButton
                          size="small"
                          onClick={() => { setEditing(contract); setDialogOpen(true); }}
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent sx={{ maxWidth: '2xl' }}>
            <DialogHeader>
              <DialogTitle>{editing?.id.startsWith("contract-") ? "New" : "Edit"} Contract</DialogTitle>
            </DialogHeader>
            {editing && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Tenant Name</Label>
                    <Input
                      value={editing.tenant_name}
                      onChange={(e) => setEditing({ ...editing, tenant_name: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Contract Number</Label>
                    <Input
                      value={editing.contract_number}
                      onChange={(e) => setEditing({ ...editing, contract_number: e.target.value })}
                    />
                  </Box>
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Type</Label>
                    <Select value={editing.type} onValueChange={(v) => setEditing({ ...editing, type: v as Contract["type"] })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="standard">Standard</SelectItem>
                        <SelectItem value="enterprise">Enterprise</SelectItem>
                        <SelectItem value="custom">Custom</SelectItem>
                      </SelectContent>
                    </Select>
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Start Date</Label>
                    <Input type="date" value={editing.start_date} onChange={(e) => setEditing({ ...editing, start_date: e.target.value })} />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>End Date</Label>
                    <Input type="date" value={editing.end_date} onChange={(e) => setEditing({ ...editing, end_date: e.target.value })} />
                  </Box>
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Value (KES)</Label>
                    <Input type="number" value={editing.value} onChange={(e) => setEditing({ ...editing, value: parseInt(e.target.value) || 0 })} />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Payment Terms</Label>
                    <Input value={editing.payment_terms} onChange={(e) => setEditing({ ...editing, payment_terms: e.target.value })} />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>SLA Level</Label>
                    <Select value={editing.sla_level} onValueChange={(v) => setEditing({ ...editing, sla_level: v as Contract["sla_level"] })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="basic">Basic</SelectItem>
                        <SelectItem value="premium">Premium</SelectItem>
                        <SelectItem value="enterprise">Enterprise</SelectItem>
                      </SelectContent>
                    </Select>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Notes</Label>
                  <Textarea value={editing.notes || ""} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
                </Box>
              </Box>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => editing && handleSave(editing)}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>
    </DashboardLayout>
  );
}
