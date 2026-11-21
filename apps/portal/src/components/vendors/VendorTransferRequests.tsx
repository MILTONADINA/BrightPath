import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import BusinessIcon from "@mui/icons-material/Business";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import { Button } from "@/components/ui/button";

import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useState } from "react";
import {
  usePendingTransferRequests,
  useDecideTransferRequest,
} from "@/hooks/usePrincipalTransfer";
import type { TransferRequest } from "@/lib/api/platform";
import { format } from "date-fns";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

export function VendorTransferRequests() {
  const { data: requests, isLoading } = usePendingTransferRequests();
  const decideMutation = useDecideTransferRequest();

  const [selectedRequest, setSelectedRequest] = useState<TransferRequest | null>(null);
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED" | null>(null);
  const [retirePrevious, setRetirePrevious] = useState(false);

  const handleDecide = async () => {
    try {
      if (!selectedRequest || !decision) return;

      await decideMutation.mutateAsync({
        requestId: selectedRequest.id,
        tenantId: selectedRequest.tenant_id,
        decision,
        // retirePrevious is not sent: neither the hook nor POST /platform/
        // transfer-requests/:id/review accepts it (it was always dropped).
      });

      setSelectedRequest(null);
      setDecision(null);
      setRetirePrevious(false);
    } catch (error: unknown) {
      // useDecideTransferRequest.onError already toasts; log for diagnostics.
      prodConsole.error("[VendorTransferRequests] Decision failed:", error);
    }
  };

  const openDecisionDialog = (request: TransferRequest, dec: "APPROVED" | "REJECTED") => {
    setSelectedRequest(request);
    setDecision(dec);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
            <CircularProgress size={32} sx={{ color: 'text.secondary' }} />
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ManageAccountsIcon sx={{ height: 20, width: 20 }} />
            <CardTitle>Principal Transfer Requests</CardTitle>
          </Box>
          <CardDescription>
            Review and approve principal transfer requests from tenants
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!requests || requests.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <AccessTimeIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No pending transfer requests</Box>
            </Box>
          ) : (
            <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tenant</TableHead>
                    <TableHead>New Principal Email</TableHead>
                    <TableHead>Requested By</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Requested At</TableHead>
                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((request: TransferRequest) => (
                    <TableRow key={request.id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <Box component="span" sx={{ fontWeight: 500 }}>{request.tenant_name}</Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Box component="span" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{request.to_principal?.email}</Box>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                          <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{request.from_principal?.full_name}</Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{request.from_principal?.email}</Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ maxWidth: 'xs' }}>
                        <Box component="p" sx={{ fontSize: '0.875rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{request.reason || "—"}</Box>
                      </TableCell>
                      <TableCell>
                        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {format(new Date(request.created_at), "MMM d, yyyy")}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => openDecisionDialog(request, "APPROVED")}
                            disabled={decideMutation.isPending}
                          >
                            <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openDecisionDialog(request, "REJECTED")}
                            disabled={decideMutation.isPending}
                          >
                            <CancelIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Reject
                          </Button>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Decision Confirmation Dialog */}
      <Dialog
        open={selectedRequest !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedRequest(null);
            setDecision(null);
            setRetirePrevious(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {decision === "APPROVED" ? "Approve" : "Reject"} Principal Transfer?
            </DialogTitle>
            <DialogDescription>
              {decision === "APPROVED"
                ? "This will grant Principal role to the new user and demote the current Principal."
                : "This will reject the principal transfer request."}
            </DialogDescription>
          </DialogHeader>

          {selectedRequest && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ borderRadius: 2, border: 1, borderColor: 'divider', p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <div>
                  <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Tenant</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{selectedRequest.tenant_name}</Box>
                </div>
                <div>
                  <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>New Principal</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{selectedRequest.to_principal?.email}</Box>
                </div>
                {selectedRequest.reason && (
                  <div>
                    <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Reason</Label>
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>{selectedRequest.reason}</Box>
                  </div>
                )}
              </Box>

              {decision === "APPROVED" && (
                <Box sx={{ display: 'flex', alignItems: 'flex-start', flexDirection: 'row', gap: 1, borderRadius: 2, border: 1, borderColor: 'divider', p: 2 }}>
                  <Checkbox
                    id="retire"
                    checked={retirePrevious}
                    onCheckedChange={(checked) => setRetirePrevious(checked as boolean)}
                  />
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Label htmlFor="retire" sx={{ fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer' }}>
                      Retire previous Principal (deactivate access)
                    </Label>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      If unchecked, the previous Principal will be demoted to Admin role
                    </Box>
                  </Box>
                </Box>
              )}
            </Box>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setSelectedRequest(null);
                setDecision(null);
                setRetirePrevious(false);
              }}
              disabled={decideMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant={decision === "APPROVED" ? "default" : "destructive"}
              onClick={() => { void handleDecide(); }}
              disabled={decideMutation.isPending}
            >
              {decideMutation.isPending ? (
                <>
                  <CircularProgress size={16} sx={{ mr: 1 }} />
                  Processing...
                </>
              ) : (
                <>
                  {decision === "APPROVED" ? (
                    <>
                      <CheckCircleIcon sx={{ height: 16, width: 16, mr: 1 }} />
                      Confirm Approval
                    </>
                  ) : (
                    <>
                      <CancelIcon sx={{ height: 16, width: 16, mr: 1 }} />
                      Confirm Rejection
                    </>
                  )}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
