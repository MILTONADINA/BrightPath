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
    if (days <= 30) return <Badge className="bg-yellow-100 text-yellow-800">Expiring ({days}d)</Badge>;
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
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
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
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Contracts & Licenses</h1>
            <p className="text-muted-foreground">
              Track enterprise contracts and renewals
            </p>
          </div>
          <Button onClick={handleNew}>
            <AddIcon className="h-4 w-4 mr-2" />
            New Contract
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Contracts</CardTitle>
              <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{contracts?.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active</CardTitle>
              <CheckCircleIcon className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{activeCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Expiring Soon</CardTitle>
              <WarningIcon className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{expiringCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Value</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">KES {(totalValue / 1000000).toFixed(1)}M</div>
            </CardContent>
          </Card>
        </div>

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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contracts?.map((contract) => (
                  <TableRow key={contract.id}>
                    <TableCell className="font-mono">{contract.contract_number}</TableCell>
                    <TableCell className="font-medium">{contract.tenant_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">{contract.type}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      <div>{format(new Date(contract.start_date), "MMM d, yyyy")}</div>
                      <div className="text-muted-foreground">to {format(new Date(contract.end_date), "MMM d, yyyy")}</div>
                    </TableCell>
                    <TableCell>KES {contract.value.toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="capitalize">{contract.sla_level}</Badge>
                    </TableCell>
                    <TableCell>{getStatusBadge(contract)}</TableCell>
                    <TableCell className="text-right">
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
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing?.id.startsWith("contract-") ? "New" : "Edit"} Contract</DialogTitle>
            </DialogHeader>
            {editing && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Tenant Name</Label>
                    <Input
                      value={editing.tenant_name}
                      onChange={(e) => setEditing({ ...editing, tenant_name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Contract Number</Label>
                    <Input
                      value={editing.contract_number}
                      onChange={(e) => setEditing({ ...editing, contract_number: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select value={editing.type} onValueChange={(v) => setEditing({ ...editing, type: v as Contract["type"] })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="standard">Standard</SelectItem>
                        <SelectItem value="enterprise">Enterprise</SelectItem>
                        <SelectItem value="custom">Custom</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Start Date</Label>
                    <Input type="date" value={editing.start_date} onChange={(e) => setEditing({ ...editing, start_date: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>End Date</Label>
                    <Input type="date" value={editing.end_date} onChange={(e) => setEditing({ ...editing, end_date: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Value (KES)</Label>
                    <Input type="number" value={editing.value} onChange={(e) => setEditing({ ...editing, value: parseInt(e.target.value) || 0 })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Payment Terms</Label>
                    <Input value={editing.payment_terms} onChange={(e) => setEditing({ ...editing, payment_terms: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>SLA Level</Label>
                    <Select value={editing.sla_level} onValueChange={(v) => setEditing({ ...editing, sla_level: v as Contract["sla_level"] })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="basic">Basic</SelectItem>
                        <SelectItem value="premium">Premium</SelectItem>
                        <SelectItem value="enterprise">Enterprise</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Notes</Label>
                  <Textarea value={editing.notes || ""} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => editing && handleSave(editing)}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
