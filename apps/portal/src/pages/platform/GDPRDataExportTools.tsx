/**
 * GDPR & Data Export Tools
 * Platform Admin - Tenant data export, deletion requests, compliance
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SecurityIcon from "@mui/icons-material/Security";
import DownloadIcon from "@mui/icons-material/Download";
import DeleteIcon from "@mui/icons-material/Delete";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { GDPRRequestsTable } from "./GDPRRequestsTable";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsArrayItem,
} from "@/hooks/usePlatformSettings";

import Box from "@mui/material/Box";

interface DataRequest {
  id: string;
  type: "export" | "deletion" | "access";
  tenant_id: string;
  tenant_name: string;
  requester_email: string;
  status: "pending" | "processing" | "completed" | "rejected";
  created_at: string;
  completed_at?: string;
  download_url?: string;
  notes?: string;
}

export default function GDPRDataExportTools() {
  const { toast } = useToast();
  const [newRequestOpen, setNewRequestOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<DataRequest | null>(null);
  const [newRequest, setNewRequest] = useState({ tenant_name: "", requester_email: "", type: "export" as DataRequest["type"] });

  // Use hooks instead of inline Supabase calls
  const { data: requests, isLoading, error, } = usePlatformSettingsValue<DataRequest[]>("gdpr_requests");
  const saveMutation = useSavePlatformSettingsArrayItem<DataRequest>();

  // Empty write-base, never fabricated records — seeding fake tenant GDPR
  // requests into the platform_settings ledger would be a compliance-data lie.
  const requestsList = requests || [];

  const handleCreate = () => {
    const newReq: DataRequest = {
      id: `req-${Date.now()}`,
      type: newRequest.type,
      tenant_id: `tenant-${Date.now()}`,
      tenant_name: newRequest.tenant_name,
      requester_email: newRequest.requester_email,
      status: "pending",
      created_at: new Date().toISOString(),
    };
    saveMutation.mutate({ key: "gdpr_requests", existingItems: requestsList, item: newReq }, {
      onSuccess: () => {
        toast({ title: "Request created" });
        setNewRequestOpen(false);
        setNewRequest({ tenant_name: "", requester_email: "", type: "export" });
      },
    });
  };

  const handleProcess = (id: string, action: "approve" | "reject" | "complete") => {
    const request = requestsList.find(r => r.id === id);
    if (!request) return;

    let updated: DataRequest;
    if (action === "complete") {
      // This page is a compliance LEDGER only: marking a request "fulfilled"
      // records the operator's action against the gdpr_requests settings array.
      // It does NOT itself export or delete tenant data — that is performed via
      // the dedicated backend GDPR routes (per-user) or tenant-deletion tooling.
      // Only export requests carry a download link (set by the real export job);
      // never fabricate one for deletion/access requests.
      updated = { ...request, status: "completed", completed_at: new Date().toISOString() };
    } else if (action === "approve") {
      updated = { ...request, status: "processing" };
    } else {
      updated = { ...request, status: "rejected" };
    }

    saveMutation.mutate({ key: "gdpr_requests", existingItems: requestsList, item: updated }, {
      onSuccess: () => {
        toast({ title: "Request updated" });
        setConfirmDeleteOpen(false);
        setSelectedRequest(null);
      },
    });
  };


  const pendingCount = requests?.filter(r => r.status === "pending").length || 0;
  const completedCount = requests?.filter(r => r.status === "completed").length || 0;

  // This tile read "2 days" — a literal, sitting beside three counters derived
  // from the real rows, under a heading that asserts measurement and directly
  // above the statutory deadline notice. The row type carries both timestamps,
  // so the average is computable; an install with no completed request shows an
  // em dash rather than a fabricated turnaround.
  const fulfilled = (requests ?? []).filter(
    (r) => r.status === "completed" && r.completed_at,
  );
  const avgFulfilmentDays = fulfilled.length
    ? fulfilled.reduce(
        (sum, r) =>
          sum +
          (new Date(r.completed_at as string).getTime() -
            new Date(r.created_at).getTime()),
        0,
      ) /
      fulfilled.length /
      86_400_000
    : null;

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
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>GDPR &amp; Data Privacy</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Manage data export and deletion requests
            </Box>
          </div>
          <Button onClick={() => setNewRequestOpen(true)}>
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Request
          </Button>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Requests</CardTitle>
              <SecurityIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{requests?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
              <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{pendingCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{completedCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Time</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }} data-testid="avg-fulfilment">
                {avgFulfilmentDays === null ? "—" : `${avgFulfilmentDays.toFixed(1)} days`}
              </Box>
            </CardContent>
          </Card>
        </Box>

        <Alert>
          <SecurityIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            <strong>GDPR Compliance:</strong> Data export requests must be fulfilled within 30 days.
            Deletion requests are irreversible and require confirmation.
          </AlertDescription>
        </Alert>

        {/* Requests Table */}
        <GDPRRequestsTable
          requests={requests || []}
          onProcess={handleProcess}
          onConfirmDelete={(request) => { setSelectedRequest(request); setConfirmDeleteOpen(true); }}
        />

        {/* New Request Dialog */}
        <Dialog open={newRequestOpen} onOpenChange={setNewRequestOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New Data Request</DialogTitle>
            </DialogHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Request Type</Label>
                <Select value={newRequest.type} onValueChange={(v) => setNewRequest({ ...newRequest, type: v as DataRequest["type"] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="export">Data Export</SelectItem>
                    <SelectItem value="deletion">Data Deletion</SelectItem>
                    <SelectItem value="access">Access Request</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Tenant Name</Label>
                <Input value={newRequest.tenant_name} onChange={(e) => setNewRequest({ ...newRequest, tenant_name: e.target.value })} />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Requester Email</Label>
                <Input type="email" value={newRequest.requester_email} onChange={(e) => setNewRequest({ ...newRequest, requester_email: e.target.value })} />
              </Box>
            </Box>
            <DialogFooter>
              <Button variant="outline" onClick={() => setNewRequestOpen(false)}>Cancel</Button>
              {/* R73: guard against a double-click — each click reads the same
                  stale requestsList and PUTs the WHOLE array, so a second click
                  clobbers the first's just-appended GDPR record (lost/duplicate). */}
              <Button onClick={handleCreate} disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Creating…" : "Create Request"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Confirm Deletion Dialog */}
        <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Mark Deletion Request Fulfilled</DialogTitle>
              <DialogDescription>
                Record that the deletion request for {selectedRequest?.tenant_name} has been
                fulfilled. This updates the compliance ledger only — it does not itself erase
                tenant data.
              </DialogDescription>
            </DialogHeader>
            <Alert>
              <AlertDescription sx={{ color: 'warning.main' }}>
                ⚠️ Confirm only after the tenant's data (students, staff, grades, financial
                records) has actually been erased via the backend GDPR erasure or tenant-deletion
                tooling. Marking this here does not perform the deletion.
              </AlertDescription>
            </Alert>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmDeleteOpen(false)}>Cancel</Button>
              <Button
                variant="destructive"
                onClick={() => selectedRequest && handleProcess(selectedRequest.id, "complete")}
                disabled={saveMutation.isPending}
              >
                <DeleteIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                {saveMutation.isPending ? "Saving…" : "Mark Fulfilled"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>
    </DashboardLayout>
  );
}
