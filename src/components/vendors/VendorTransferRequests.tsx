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
import { format } from "date-fns";

export function VendorTransferRequests() {
  const { data: requests, isLoading } = usePendingTransferRequests();
  const decideMutation = useDecideTransferRequest();

  type RequestRow = {
    id: string;
    new_email: string;
    reason: string | null;
    created_at: string;
    tenant?: { name: string } | null;
    requester?: { full_name?: string | null; email?: string | null } | null;
  };

  const [selectedRequest, setSelectedRequest] = useState<RequestRow | null>(null);
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED" | null>(null);
  const [retirePrevious, setRetirePrevious] = useState(false);

  const handleDecide = async () => {
    if (!selectedRequest || !decision) return;

    await decideMutation.mutateAsync({
      requestId: selectedRequest.id,
      decision,
      retirePrevious: decision === "APPROVED" ? retirePrevious : false,
    });

    setSelectedRequest(null);
    setDecision(null);
    setRetirePrevious(false);
  };

  const openDecisionDialog = (request: RequestRow, dec: "APPROVED" | "REJECTED") => {
    setSelectedRequest(request);
    setDecision(dec);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-12">
            <CircularProgress className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ManageAccountsIcon className="h-5 w-5" />
            <CardTitle>Principal Transfer Requests</CardTitle>
          </div>
          <CardDescription>
            Review and approve principal transfer requests from tenants
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!requests || requests.length === 0 ? (
            <div className="text-center py-12">
              <AccessTimeIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-sm text-muted-foreground">No pending transfer requests</p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tenant</TableHead>
                    <TableHead>New Principal Email</TableHead>
                    <TableHead>Requested By</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Requested At</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((request: RequestRow) => (
                    <TableRow key={request.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <BusinessIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{request.tenant?.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-sm">{request.new_email}</span>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <p className="text-sm font-medium">{request.requester?.full_name}</p>
                          <p className="text-xs text-muted-foreground">{request.requester?.email}</p>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <p className="text-sm line-clamp-2">{request.reason || "—"}</p>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">
                          {format(new Date(request.created_at), "MMM d, yyyy")}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => openDecisionDialog(request, "APPROVED")}
                            disabled={decideMutation.isPending}
                          >
                            <CheckCircleIcon className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openDecisionDialog(request, "REJECTED")}
                            disabled={decideMutation.isPending}
                          >
                            <CancelIcon className="h-4 w-4 mr-1" />
                            Reject
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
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
            <div className="space-y-4">
              <div className="rounded-lg border p-4 space-y-2">
                <div>
                  <Label className="text-xs text-muted-foreground">Tenant</Label>
                  <p className="text-sm font-medium">{selectedRequest.tenant?.name}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">New Principal</Label>
                  <p className="text-sm font-medium">{selectedRequest.new_email}</p>
                </div>
                {selectedRequest.reason && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Reason</Label>
                    <p className="text-sm">{selectedRequest.reason}</p>
                  </div>
                )}
              </div>

              {decision === "APPROVED" && (
                <div className="flex items-start space-x-2 rounded-lg border p-4">
                  <Checkbox
                    id="retire"
                    checked={retirePrevious}
                    onCheckedChange={(checked) => setRetirePrevious(checked as boolean)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="retire" className="text-sm font-medium cursor-pointer">
                      Retire previous Principal (deactivate access)
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      If unchecked, the previous Principal will be demoted to Admin role
                    </p>
                  </div>
                </div>
              )}
            </div>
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
              onClick={handleDecide}
              disabled={decideMutation.isPending}
            >
              {decideMutation.isPending ? (
                <>
                  <CircularProgress className="h-4 w-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  {decision === "APPROVED" ? (
                    <>
                      <CheckCircleIcon className="h-4 w-4 mr-2" />
                      Confirm Approval
                    </>
                  ) : (
                    <>
                      <CancelIcon className="h-4 w-4 mr-2" />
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
