/**
 * Principal Transfer Requests
 * Vendor page to manage principal transfer requests
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";

import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  usePendingTransferRequests,
  useDecideTransferRequest,
} from "@/hooks/usePrincipalTransfer";
import { useAuth } from "@/contexts/AuthContext";
import { format, formatDistanceToNow } from "date-fns";

import Box from "@mui/material/Box";

interface DecisionDialog {
  requestId: string;
  tenantId: string;
  decision: "APPROVED" | "REJECTED";
  tenantName: string;
  newEmail: string;
}

export default function PrincipalTransferRequests() {
  const { hasRole } = useAuth();

  if (!hasRole("platform_admin")) {
    return (
      <ErrorState
        title="Transfer review unavailable"
        message="Principal transfer decisions are restricted to platform administrators."
      />
    );
  }

  return <PlatformTransferReviewQueue />;
}

function PlatformTransferReviewQueue() {
  const [decisionDialog, setDecisionDialog] = useState<DecisionDialog | null>(null);

  const { data: requests, isLoading, error, } = usePendingTransferRequests();
  const decideRequest = useDecideTransferRequest();

  const handleDecision = () => {
    if (decisionDialog) {
      decideRequest.mutate({
        requestId: decisionDialog.requestId,
        tenantId: decisionDialog.tenantId,
        decision: decisionDialog.decision,
      });
      setDecisionDialog(null);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Principal Transfer Requests"
        description="Manage pending principal transfer requests from schools"
      />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{requests?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>Oldest Request</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
              {requests && requests.length > 0
                ? formatDistanceToNow(new Date(requests[requests.length - 1].created_at), {
                    addSuffix: true,
                  })
                : "-"}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Action Required</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'orange.600' }}>
              {requests?.length || 0} pending
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Requests Table */}
      <Card>
        <CardHeader>
          <CardTitle>Transfer Requests</CardTitle>
          <CardDescription>Review and approve or reject principal transfer requests</CardDescription>
        </CardHeader>
        <CardContent>
          {requests && requests.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School</TableHead>
                  <TableHead>Requested By</TableHead>
                  <TableHead>New Principal Email</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {request.tenant_name || "Unknown School"}
                    </TableCell>
                    <TableCell>
                      <div>
                        <Box sx={{ fontWeight: 500 }}>{request.from_principal?.full_name || "Unknown"}</Box>
                        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {request.from_principal?.email}
                        </Box>
                      </div>
                    </TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{request.to_principal?.email}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'text.secondary' }}>
                      {request.reason || "-"}
                    </TableCell>
                    <TableCell>
                      <span title={format(new Date(request.created_at), "PPpp")}>
                        {formatDistanceToNow(new Date(request.created_at), { addSuffix: true })}
                      </span>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant="secondary">{request.status}</Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right', display: 'flex', flexDirection: 'row', gap: 1 }}>
                      <Button
                        variant="outline"
                        size="sm"
                        sx={{ color: 'success.main' }}
                        onClick={() =>
                          setDecisionDialog({
                            requestId: request.id,
                            tenantId: request.tenant_id,
                            decision: "APPROVED",
                            tenantName: request.tenant_name || "Unknown School",
                            newEmail: request.to_principal?.email || "",
                          })
                        }
                      >
                        <CheckIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        sx={{ color: 'error.main' }}
                        onClick={() =>
                          setDecisionDialog({
                            requestId: request.id,
                            tenantId: request.tenant_id,
                            decision: "REJECTED",
                            tenantName: request.tenant_name || "Unknown School",
                            newEmail: request.to_principal?.email || "",
                          })
                        }
                      >
                        <CloseIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        Reject
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={SwapHorizIcon}
              title="No pending transfer requests"
              description="Transfer requests from schools will appear here for your review."
            />
          )}
        </CardContent>
      </Card>

      {/* Decision Confirmation Dialog */}
      <AlertDialog open={!!decisionDialog} onOpenChange={() => setDecisionDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {decisionDialog?.decision === "APPROVED" ? "Approve" : "Reject"} Transfer Request?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {decisionDialog?.decision === "APPROVED" ? (
                <>
                  Approving will transfer principal access for{" "}
                  <strong>{decisionDialog?.tenantName}</strong> to{" "}
                  <strong>{decisionDialog?.newEmail}</strong>. The previous principal's access
                  will be retired.
                </>
              ) : (
                <>
                  Rejecting will deny the principal transfer request for{" "}
                  <strong>{decisionDialog?.tenantName}</strong>. The school will be notified.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={
                decisionDialog?.decision === "APPROVED"
                  ? "bg-green-600 hover:bg-green-700"
                  : "bg-destructive hover:bg-destructive/90"
              }
              onClick={handleDecision}
            >
              {decisionDialog?.decision === "APPROVED" ? "Approve Transfer" : "Reject Request"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
