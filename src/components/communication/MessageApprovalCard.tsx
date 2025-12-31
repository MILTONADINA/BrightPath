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

export function MessageApprovalCard() {
  const { data: approvals, isLoading } = useMessageApprovals();
  const approveMutation = useApproveMessage();
  const [rejectionReason, setRejectionReason] = useState("");
  const [selectedApproval, setSelectedApproval] =
    useState<MessageApprovalWithDetails | null>(null);

  const pendingApprovals = (approvals?.filter((a) => a.status === "pending") ||
    []) as MessageApprovalWithDetails[];

  const handleApprove = async (approvalId: string) => {
    await approveMutation.mutateAsync({
      approvalId,
      status: "approved",
    });
  };

  const handleReject = async () => {
    if (!selectedApproval) return;

    await approveMutation.mutateAsync({
      approvalId: selectedApproval.id,
      status: "rejected",
      rejectionReason,
    });

    setSelectedApproval(null);
    setRejectionReason("");
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Pending Approvals</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Loading approvals...</p>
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
        <div className="flex items-center justify-between">
          <CardTitle>Pending Approvals</CardTitle>
          <Badge variant="secondary">
            <AccessTimeIcon className="h-3 w-3 mr-1" />
            {pendingApprovals.length} pending
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {pendingApprovals.map((approval) => (
          <div key={approval.id} className="border rounded-lg p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <PersonIcon className="h-4 w-4 text-muted-foreground" />
                  <p className="font-medium">
                    {approval.requested_by_profile?.full_name || "Unknown"}
                  </p>
                </div>
                <p className="text-sm text-muted-foreground">
                  {formatDistanceToNow(new Date(approval.created_at), {
                    addSuffix: true,
                  })}
                </p>
              </div>
              <Badge variant="outline">
                {approval.recipient_count} recipients
              </Badge>
            </div>

            <div className="bg-muted/50 p-3 rounded-md">
              <p className="text-sm line-clamp-3">{approval.message_preview}</p>
            </div>

            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => handleApprove(approval.id)}
                disabled={approveMutation.isPending}
              >
                <CheckCircleIcon className="h-4 w-4 mr-1" />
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
                    <CancelIcon className="h-4 w-4 mr-1" />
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
                  <div className="space-y-2">
                    <Label>Rejection Reason</Label>
                    <Textarea
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Enter reason for rejection..."
                      rows={4}
                    />
                  </div>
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
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
