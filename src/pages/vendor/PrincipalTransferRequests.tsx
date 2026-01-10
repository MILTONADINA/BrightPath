/**
 * Principal Transfer Requests
 * Vendor page to manage principal transfer requests
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import PersonIcon from "@mui/icons-material/Person";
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
import { format, formatDistanceToNow } from "date-fns";
import { useTranslation } from "react-i18next";

interface DecisionDialog {
  requestId: string;
  decision: "APPROVED" | "REJECTED";
  tenantName: string;
  newEmail: string;
}

export default function PrincipalTransferRequests() {
  const { t } = useTranslation('pages');
  const [decisionDialog, setDecisionDialog] = useState<DecisionDialog | null>(null);

  const { data: requests, isLoading, error: requestsError } = usePendingTransferRequests();
  const decideRequest = useDecideTransferRequest();

  const handleDecision = () => {
    if (decisionDialog) {
      decideRequest.mutate({
        requestId: decisionDialog.requestId,
        decision: decisionDialog.decision,
        retirePrevious: true,
      });
      setDecisionDialog(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader
        title="Principal Transfer Requests"
        description="Manage pending principal transfer requests from schools"
      />

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Pending Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{requests?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-yellow-600">Oldest Request</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-medium">
              {requests && requests.length > 0
                ? formatDistanceToNow(new Date(requests[requests.length - 1].created_at), {
                    addSuffix: true,
                  })
                : "-"}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Action Required</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-orange-600">
              {requests?.length || 0} pending
            </div>
          </CardContent>
        </Card>
      </div>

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
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request: {
                  id: string;
                  tenant?: { name: string } | null;
                  requester?: { full_name: string; email: string } | null;
                  new_email: string;
                  reason: string | null;
                  created_at: string;
                  status: string;
                }) => (
                  <TableRow key={request.id}>
                    <TableCell className="font-medium">
                      {request.tenant?.name || "Unknown School"}
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{request.requester?.full_name || "Unknown"}</div>
                        <div className="text-xs text-muted-foreground">
                          {request.requester?.email}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{request.new_email}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground">
                      {request.reason || "-"}
                    </TableCell>
                    <TableCell>
                      <span title={format(new Date(request.created_at), "PPpp")}>
                        {formatDistanceToNow(new Date(request.created_at), { addSuffix: true })}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="secondary">{request.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-green-600"
                        onClick={() =>
                          setDecisionDialog({
                            requestId: request.id,
                            decision: "APPROVED",
                            tenantName: request.tenant?.name || "Unknown School",
                            newEmail: request.new_email,
                          })
                        }
                      >
                        <CheckIcon className="h-4 w-4 mr-1" />
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600"
                        onClick={() =>
                          setDecisionDialog({
                            requestId: request.id,
                            decision: "REJECTED",
                            tenantName: request.tenant?.name || "Unknown School",
                            newEmail: request.new_email,
                          })
                        }
                      >
                        <CloseIcon className="h-4 w-4 mr-1" />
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
    </div>
  );
}
