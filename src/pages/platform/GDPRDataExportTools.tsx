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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow, format } from "date-fns";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsArrayItem,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";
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

const DEFAULT_REQUESTS: DataRequest[] = [
  { id: "req-1", type: "export", tenant_id: "tenant-1", tenant_name: "Springfield High", requester_email: "admin@springfield.edu", status: "completed", created_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), completed_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), download_url: "/exports/springfield-export.zip" },
  { id: "req-2", type: "deletion", tenant_id: "tenant-2", tenant_name: "Old Academy", requester_email: "dpo@oldacademy.com", status: "pending", created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), notes: "Tenant has cancelled subscription" },
  { id: "req-3", type: "access", tenant_id: "tenant-3", tenant_name: "Nairobi School", requester_email: "parent@gmail.com", status: "processing", created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() },
];

export default function GDPRDataExportTools() {
  const { t } = useTranslation('pages');
  const { toast } = useToast();
  const [newRequestOpen, setNewRequestOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<DataRequest | null>(null);
  const [newRequest, setNewRequest] = useState({ tenant_name: "", requester_email: "", type: "export" as DataRequest["type"] });

  // Use hooks instead of inline Supabase calls
  const { data: requests, isLoading, error: requestsError } = usePlatformSettingsValue<DataRequest[]>("gdpr_requests");
  const saveMutation = useSavePlatformSettingsArrayItem<DataRequest>();

  const requestsList = requests || DEFAULT_REQUESTS;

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
      updated = { ...request, status: "completed", completed_at: new Date().toISOString(), download_url: `/exports/${request.tenant_name.toLowerCase().replace(/\s/g, "-")}-export.zip` };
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


  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed": return <Badge variant="default">Completed</Badge>;
      case "processing": return <Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>Processing</Badge>;
      case "pending": return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Pending</Badge>;
      case "rejected": return <Badge variant="destructive">Rejected</Badge>;
      default: return null;
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "export": return <Badge variant="outline">Data Export</Badge>;
      case "deletion": return <Badge variant="destructive">Deletion</Badge>;
      case "access": return <Badge variant="secondary">Access Request</Badge>;
      default: return null;
    }
  };

  const pendingCount = requests?.filter(r => r.status === "pending").length || 0;
  const completedCount = requests?.filter(r => r.status === "completed").length || 0;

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
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>GDPR & Data Privacy</Box>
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
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>2 days</Box>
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
        <Card>
          <CardHeader>
            <CardTitle>Data Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Requester</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests?.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>{getTypeBadge(request.type)}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{request.tenant_name}</TableCell>
                    <TableCell>{request.requester_email}</TableCell>
                    <TableCell>{getStatusBadge(request.status)}</TableCell>
                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {formatDistanceToNow(new Date(request.created_at), { addSuffix: true })}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        {request.status === "pending" && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => processMutation.mutate({ id: request.id, action: "approve" })}
                            >
                              Approve
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => processMutation.mutate({ id: request.id, action: "reject" })}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        {request.status === "processing" && (
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => {
                              if (request.type === "deletion") {
                                setSelectedRequest(request);
                                setConfirmDeleteOpen(true);
                              } else {
                                processMutation.mutate({ id: request.id, action: "complete" });
                              }
                            }}
                          >
                            {request.type === "deletion" ? <DeleteIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> : <DownloadIcon sx={{ height: 16, width: 16, mr: 0.5 }} />}
                            Complete
                          </Button>
                        )}
                        {request.status === "completed" && request.download_url && (
                          <Button variant="outline" size="sm">
                            <DownloadIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Download
                          </Button>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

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
              <Button onClick={() => createMutation.mutate()}>Create Request</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Confirm Deletion Dialog */}
        <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirm Data Deletion</DialogTitle>
              <DialogDescription>
                This action cannot be undone. All data for {selectedRequest?.tenant_name} will be permanently deleted.
              </DialogDescription>
            </DialogHeader>
            <Alert>
              <AlertDescription sx={{ color: 'error.main' }}>
                ⚠️ This will delete all students, staff, grades, and financial records for this tenant.
              </AlertDescription>
            </Alert>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmDeleteOpen(false)}>Cancel</Button>
              <Button
                variant="destructive"
                onClick={() => selectedRequest && processMutation.mutate({ id: selectedRequest.id, action: "complete" })}
              >
                <DeleteIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                Delete All Data
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>
    </DashboardLayout>
  );
}
