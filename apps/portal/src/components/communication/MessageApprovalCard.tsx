import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PersonIcon from "@mui/icons-material/Person";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import type { MessageApprovalWithDetails } from "@/types/communication";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  useMessageApprovals,
  useApproveMessage,
} from "@/hooks/useCommunicationPermissions";
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";
import { Box } from "@mui/material";

export function MessageApprovalCard() {
  const { data: approvals, isLoading } = useMessageApprovals();
  const approveMutation = useApproveMessage();
  const [rejectionReason, setRejectionReason] = useState("");
  const [selectedApproval, setSelectedApproval] =
    useState<MessageApprovalWithDetails | null>(null);

  const pendingApprovals = (approvals?.filter((a) => a.status === "pending") ||
    []) as MessageApprovalWithDetails[];

  const handleApprove = (approvalId: string) => {
    approveMutation.mutate({
      approvalId,
      status: "approved",
    });
  };

  const handleReject = () => {
    if (!selectedApproval) return;

    approveMutation.mutate(
      {
        approvalId: selectedApproval.id,
        status: "rejected",
        rejectionReason,
      },
      {
        onSuccess: () => {
          setSelectedApproval(null);
          setRejectionReason("");
        },
      },
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Pending Approvals</CardTitle>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Loading approvals...</Box>
        </CardContent>
      </Card>
    );
  }

  if (pendingApprovals.length === 0) {
    return null; // Don't show card if no pending approvals
  }

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <CardTitle>Pending Approvals</CardTitle>
          <Badge variant="secondary">
            <AccessTimeIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
            {pendingApprovals.length} pending
          </Badge>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {pendingApprovals.map((approval) => (
          <Box key={approval.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {approval.requested_by_profile?.full_name || "Unknown"}
                  </Box>
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {formatDistanceToNow(new Date(approval.created_at), {
                    addSuffix: true,
                  })}
                </Box>
              </Box>
              <Badge variant="outline">
                {approval.recipient_count == null
                  ? "Audience resolved at send time"
                  : `${approval.recipient_count} recipients`}
              </Badge>
            </Box>

            <Box sx={{ p: 1.5, borderRadius: 1, bgcolor: 'action.selected' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>{approval.message_preview}</Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                size="sm"
                onClick={() => handleApprove(approval.id)}
                disabled={approveMutation.isPending}
              >
                <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                Approve
              </Button>

              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setSelectedApproval(approval)}
                    disabled={approveMutation.isPending}
                  >
                    <CancelIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                    Reject
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Reject Message</DialogTitle>
                    <DialogDescription>
                      Please provide a reason for rejecting this message
                    </DialogDescription>
                  </DialogHeader>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Rejection Reason</Label>
                    <Textarea
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Enter reason for rejection..."
                      rows={4}
                    />
                  </Box>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => setSelectedApproval(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={handleReject}
                      disabled={!rejectionReason.trim()}
                    >
                      Reject Message
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </Box>
          </Box>
        ))}
      </CardContent>
    </Card>
  );
}
