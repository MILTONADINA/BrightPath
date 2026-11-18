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
  transferCreationAvailable,
} from "@/hooks/usePrincipalTransfer";
import Tooltip from "@mui/material/Tooltip";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Box } from "@mui/material";

export function PrincipalTransferSection() {
  const { profile: _profile } = useAuth();
  const { data: currentRequest, isLoading } = useCurrentTransferRequest();
  const createMutation = useCreateTransferRequest();
  const cancelMutation = useCancelTransferRequest();

  const [newEmail, setNewEmail] = useState("");
  const [reason, setReason] = useState("");
  const [cancelConfirmation, setCancelConfirmation] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;

    createMutation.mutate(
      {
        newEmail: newEmail.trim(),
        reason: reason.trim() || undefined,
      },
      {
        onSuccess: () => {
          setNewEmail("");
          setReason("");
        },
      },
    );
  };

  const handleCancel = () => {
    if (!currentRequest?.id) return;
    setCancelConfirmation(true);
  };

  const confirmCancel = async () => {
    if (currentRequest?.id) {
      await cancelMutation.mutateAsync(currentRequest.id);
    }
  };

  const getStatusBadge = (status: string) => {
    // R65: backend returns LOWERCASE status — match it or every case falls
    // through to the raw-string default.
    switch (status) {
      case "pending":
        return <Badge variant="secondary"><AccessTimeIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Pending Approval</Badge>;
      case "approved":
        return <Badge variant="default" sx={{ bgcolor: 'success.main' }}><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Approved</Badge>;
      case "rejected":
        return <Badge variant="destructive"><CancelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Rejected</Badge>;
      case "cancelled":
        return <Badge variant="outline"><CancelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={32} sx={{ color: 'text.secondary' }} />
          </Box>
        </CardContent>
      </Card>
    );
  }

  const hasPendingRequest = currentRequest?.status === "pending";

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ManageAccountsIcon sx={{ height: 20, width: 20 }} />
            <CardTitle>Principal Transfer</CardTitle>
          </Box>
          <CardDescription>
            Request to transfer the Principal role to another user. Only Vendor can approve these requests.
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Current Request Status */}
          {currentRequest && (
            <Box sx={{ borderRadius: 2, border: 1, borderColor: 'divider', p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Current Request</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Requested on{" "}
                    {currentRequest.created_at
                      ? format(new Date(currentRequest.created_at), "MMM d, yyyy 'at' h:mm a")
                      : "an unknown date"}
                  </Box>
                </Box>
                {getStatusBadge(currentRequest.status)}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <div>
                  <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>New Principal Email</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{currentRequest.to_principal?.email || "-"}</Box>
                </div>
                {currentRequest.reason && (
                  <div>
                    <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Reason</Label>
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>{currentRequest.reason}</Box>
                  </div>
                )}
                {currentRequest.approved_at && (
                  <div>
                    <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {currentRequest.status === "approved" ? "Approved" : "Decided"} on
                    </Label>
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>
                      {format(new Date(currentRequest.approved_at), "MMM d, yyyy 'at' h:mm a")}
                    </Box>
                  </div>
                )}
              </Box>

              {hasPendingRequest && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCancel}
                  disabled={cancelMutation.isPending}
                >
                  {cancelMutation.isPending ? (
                    <>
                      <CircularProgress size={16} sx={{ mr: 1 }} />
                      Cancelling...
                    </>
                  ) : (
                    "Cancel Request"
                  )}
                </Button>
              )}
            </Box>
          )}

          {/* Request Form */}
          {!hasPendingRequest && (
            <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Enter the email of the user who will become the new Principal
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="reason">Reason (Optional)</Label>
                <Textarea
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why this transfer is needed..."
                  rows={3}
                  disabled={createMutation.isPending}
                />
              </Box>

              <Box sx={{ display: 'flex', gap: 1 }}>
                <Tooltip
                  title={
                    transferCreationAvailable
                      ? ""
                      : "Principal transfers are submitted from the school owner console."
                  }
                >
                  <Box component="span">
                    <Button
                      type="submit"
                      disabled={
                        !transferCreationAvailable ||
                        createMutation.isPending ||
                        !newEmail.trim()
                      }
                    >
                      {createMutation.isPending ? (
                        <>
                          <CircularProgress size={16} sx={{ mr: 1 }} />
                          Submitting...
                        </>
                      ) : (
                        "Submit Request"
                      )}
                    </Button>
                  </Box>
                </Tooltip>
              </Box>

              <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 1.5 }}>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  <strong>Note:</strong> Once submitted, this request will be sent to the Vendor for approval.
                  The current Principal will be demoted to Admin role upon approval.
                </Box>
              </Box>
            </Box>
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
        errorReported
      />
    </>
  );
}
