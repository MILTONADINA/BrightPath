/**
 * Approval Queue Component
 * Shows pending message approvals for reviewers
 */

import React from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useCommunicationTemplates } from "@/hooks/useCommunicationTemplates";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

export function ApprovalQueue() {
  const { pendingApprovals, reviewApproval, isReviewing } = useCommunicationTemplates();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = React.useState("");

  const handleApprove = (id: string) => {
    reviewApproval({
      id,
      status: 'approved',
    });
  };

  const handleReject = (id: string) => {
    if (!rejectionReason.trim()) {
      toast.error("Please provide a reason for rejection");
      return;
    }
    reviewApproval({
      id,
      status: 'rejected',
      rejectionReason,
    });
    setSelectedId(null);
    setRejectionReason("");
  };

  if (pendingApprovals.length === 0) {
    return (
      <Card>
        <CardContent className="text-center py-12">
          <AccessTimeIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">No pending approvals</h3>
          <p className="text-muted-foreground">
            All messages have been reviewed
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {pendingApprovals.map((approval) => (
        <Card key={approval.id}>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-lg">Message Approval Request</CardTitle>
                <CardDescription className="mt-1">
                  Submitted {formatDistanceToNow(new Date(approval.created_at), { addSuffix: true })}
                </CardDescription>
              </div>
              <Badge variant="outline">
                {approval.reviewer_role}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border p-4 bg-muted/50">
              <p className="text-sm font-medium mb-2">Message ID:</p>
              <p className="text-sm text-muted-foreground font-mono">
                {approval.message_id}
              </p>
            </div>

            {selectedId === approval.id ? (
              <div className="space-y-2">
                <Textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Provide a reason for rejection..."
                  rows={3}
                />
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleReject(approval.id)}
                    disabled={isReviewing}
                  >
                    Confirm Rejection
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedId(null);
                      setRejectionReason("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => handleApprove(approval.id)}
                  disabled={isReviewing}
                >
                  <CheckCircleIcon className="h-4 w-4 mr-1" />
                  Approve
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedId(approval.id)}
                  disabled={isReviewing}
                >
                  <CancelIcon className="h-4 w-4 mr-1" />
                  Reject
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
