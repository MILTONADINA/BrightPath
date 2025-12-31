import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import {
  useCurrentTransferRequest,
  useCreateTransferRequest,
  useCancelTransferRequest,
} from "@/hooks/usePrincipalTransfer";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function PrincipalTransferSection() {
  const { profile: _profile } = useAuth();
  const { data: currentRequest, isLoading } = useCurrentTransferRequest();
  const createMutation = useCreateTransferRequest();
  const cancelMutation = useCancelTransferRequest();

  const [newEmail, setNewEmail] = useState("");
  const [reason, setReason] = useState("");
  const [cancelConfirmation, setCancelConfirmation] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;

    await createMutation.mutateAsync({
      newEmail: newEmail.trim(),
      reason: reason.trim() || undefined,
    });

    setNewEmail("");
    setReason("");
  };

  const handleCancel = async () => {
    if (!currentRequest?.id) return;
    setCancelConfirmation(true);
  };

  const confirmCancel = async () => {
    if (currentRequest?.id) {
      await cancelMutation.mutateAsync(currentRequest.id);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return <Badge variant="secondary"><AccessTimeIcon className="h-3 w-3 mr-1" />Pending Approval</Badge>;
      case "APPROVED":
        return <Badge variant="default" className="bg-success"><CheckCircleIcon className="h-3 w-3 mr-1" />Approved</Badge>;
      case "REJECTED":
        return <Badge variant="destructive"><CancelIcon className="h-3 w-3 mr-1" />Rejected</Badge>;
      case "CANCELLED":
        return <Badge variant="outline"><CancelIcon className="h-3 w-3 mr-1" />Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-8">
            <CircularProgress className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const hasPendingRequest = currentRequest?.status === "PENDING";

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ManageAccountsIcon className="h-5 w-5" />
            <CardTitle>Principal Transfer</CardTitle>
          </div>
          <CardDescription>
            Request to transfer the Principal role to another user. Only Vendor can approve these requests.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Current Request Status */}
          {currentRequest && (
            <div className="rounded-lg border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-medium">Current Request</p>
                  <p className="text-sm text-muted-foreground">
                    Requested on {format(new Date(currentRequest.created_at), "MMM d, yyyy 'at' h:mm a")}
                  </p>
                </div>
                {getStatusBadge(currentRequest.status)}
              </div>

              <div className="space-y-2">
                <div>
                  <Label className="text-xs text-muted-foreground">New Principal Email</Label>
                  <p className="text-sm font-medium">{currentRequest.new_email}</p>
                </div>
                {currentRequest.reason && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Reason</Label>
                    <p className="text-sm">{currentRequest.reason}</p>
                  </div>
                )}
                {currentRequest.decided_at && (
                  <div>
                    <Label className="text-xs text-muted-foreground">
                      {currentRequest.status === "APPROVED" ? "Approved" : "Decided"} on
                    </Label>
                    <p className="text-sm">
                      {format(new Date(currentRequest.decided_at), "MMM d, yyyy 'at' h:mm a")}
                    </p>
                  </div>
                )}
              </div>

              {hasPendingRequest && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCancel}
                  disabled={cancelMutation.isPending}
                >
                  {cancelMutation.isPending ? (
                    <>
                      <CircularProgress className="h-4 w-4 mr-2 animate-spin" />
                      Cancelling...
                    </>
                  ) : (
                    "Cancel Request"
                  )}
                </Button>
              )}
            </div>
          )}

          {/* Request Form */}
          {!hasPendingRequest && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-email">New Principal Email *</Label>
                <Input
                  id="new-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="email@example.com"
                  required
                  disabled={createMutation.isPending}
                />
                <p className="text-xs text-muted-foreground">
                  Enter the email of the user who will become the new Principal
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reason">Reason (Optional)</Label>
                <Textarea
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why this transfer is needed..."
                  rows={3}
                  disabled={createMutation.isPending}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={createMutation.isPending || !newEmail.trim()}
                >
                  {createMutation.isPending ? (
                    <>
                      <CircularProgress className="h-4 w-4 mr-2 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "Submit Request"
                  )}
                </Button>
              </div>

              <div className="rounded-lg bg-muted p-3">
                <p className="text-xs text-muted-foreground">
                  <strong>Note:</strong> Once submitted, this request will be sent to the Vendor for approval.
                  The current Principal will be demoted to Admin role upon approval.
                </p>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={cancelConfirmation}
        onOpenChange={setCancelConfirmation}
        title="Cancel Principal Transfer Request"
        description="Are you sure you want to cancel this principal transfer request?"
        confirmText="Cancel Request"
        cancelText="Keep Request"
        variant="destructive"
        onConfirm={confirmCancel}
      />
    </>
  );
}
