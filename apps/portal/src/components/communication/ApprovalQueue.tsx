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
import { Box } from "@mui/material";
import type { MessageApproval } from "@/types/communication";
import { ErrorState } from "@/components/shared/ErrorState";

type ApprovalWithEvidence = MessageApproval & {
  reason?: string | null;
  expires_at?: string | null;
  communication?: {
    subject?: string | null;
    body?: string | null;
    recipients?: Array<{ count?: number | null }>;
  } | null;
  requested_by_profile?: { full_name?: string | null } | null;
};

export function ApprovalQueue() {
  const { pendingApprovals, isLoading, error, refetch, reviewApproval, isReviewing } = useCommunicationTemplates();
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

  if (isLoading) return <Box sx={{ textAlign: "center", py: 4 }}>Loading approvals...</Box>;
  // INV-TRUTH-001: a failed approval read cannot become the reassuring "all reviewed" state.
  if (error) return <ErrorState error={error} retry={() => { void refetch(); }} />;
  if (pendingApprovals.length === 0) {
    return (
      <Card>
        <CardContent sx={{ textAlign: 'center', py: 6 }}>
          <AccessTimeIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
          <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No pending approvals</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            All messages have been reviewed
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {(pendingApprovals as ApprovalWithEvidence[]).map((approval) => {
        const recipientCount =
          approval.communication?.recipients?.reduce(
            (total, recipient) => total + (recipient.count ?? 0),
            0,
          ) ?? 0;
        return (
        <Card key={approval.id}>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <div>
                <CardTitle sx={{ fontSize: '1.125rem' }}>Message Approval Request</CardTitle>
                <CardDescription sx={{ mt: 0.5 }}>
                  Submitted {formatDistanceToNow(new Date(approval.created_at), { addSuffix: true })}
                </CardDescription>
              </div>
              <Badge variant="outline">
                {approval.reviewer_role}
              </Badge>
            </Box>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ borderRadius: 2, border: 1, borderColor: 'divider', p: 2, bgcolor: 'action.selected', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Box>
                <Box component="p" sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'text.secondary' }}>Subject</Box>
                <Box component="p" sx={{ fontSize: '1rem', fontWeight: 600 }}>
                  {approval.communication?.subject?.trim() || "Untitled message"}
                </Box>
              </Box>
              <Box>
                <Box component="p" sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'text.secondary' }}>Message</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {approval.communication?.body?.trim() || "No message body was supplied."}
                </Box>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1 }}>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  <Box component="span" sx={{ fontWeight: 600 }}>Requested by:</Box>{' '}
                  {approval.requested_by_profile?.full_name?.trim() || "Unknown requester"}
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  <Box component="span" sx={{ fontWeight: 600 }}>Recipients:</Box>{' '}
                  {recipientCount}
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  <Box component="span" sx={{ fontWeight: 600 }}>Reason:</Box>{' '}
                  {approval.reason?.trim() || "No reason supplied"}
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  <Box component="span" sx={{ fontWeight: 600 }}>Expires:</Box>{' '}
                  {approval.expires_at
                    ? formatDistanceToNow(new Date(approval.expires_at), { addSuffix: true })
                    : "No expiry"}
                </Box>
              </Box>
            </Box>

            {selectedId === approval.id ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Provide a reason for rejection..."
                  rows={3}
                />
                <Box sx={{ display: 'flex', gap: 1 }}>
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
                </Box>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => handleApprove(approval.id)}
                  disabled={isReviewing}
                >
                  <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                  Approve
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedId(approval.id)}
                  disabled={isReviewing}
                >
                  <CancelIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                  Reject
                </Button>
              </Box>
            )}
          </CardContent>
        </Card>
        );
      })}
    </Box>
  );
}
