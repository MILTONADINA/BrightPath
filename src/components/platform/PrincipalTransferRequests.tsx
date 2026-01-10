import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PersonIcon from "@mui/icons-material/Person";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchTransferRequests,
  reviewTransferRequest,
  TransferRequest,
} from "@/lib/api/platform";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/useToast";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

export function PrincipalTransferRequests() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedRequest, setSelectedRequest] = useState<TransferRequest | null>(null);
  const [reviewAction, setReviewAction] = useState<"approve" | "reject" | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  // Query: Fetch transfer requests via backend API
  const { data: requests, isLoading } = useQuery({
    queryKey: ["principal-transfer-requests"],
    queryFn: fetchTransferRequests,
  });

  // Mutation: Review transfer request via backend API
  const reviewMutation = useMutation({
    mutationFn: async ({
      requestId,
      action,
      reason,
    }: {
      requestId: string;
      action: "approve" | "reject";
      reason?: string;
    }) => {
      return reviewTransferRequest(requestId, { action, reason });
    },
    onSuccess: (result, variables) => {
      toast({
        title: variables.action === "approve" ? "Transfer Approved" : "Transfer Rejected",
        description: result.message,
      });
      queryClient.invalidateQueries({ queryKey: ["principal-transfer-requests"] });
      closeDialog();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const openDialog = (request: TransferRequest, action: "approve" | "reject") => {
    setSelectedRequest(request);
    setReviewAction(action);
    setRejectionReason("");
  };

  const closeDialog = () => {
    setSelectedRequest(null);
    setReviewAction(null);
    setRejectionReason("");
  };

  const handleReview = () => {
    if (!selectedRequest || !reviewAction) return;
    reviewMutation.mutate({
      requestId: selectedRequest.id,
      action: reviewAction,
      reason: reviewAction === "reject" ? rejectionReason : undefined,
    });
  };

  if (isLoading) {
    return <LoadingSpinner />;
  }

  const pendingRequests = requests?.filter((r) => r.status === "pending") || [];
  const reviewedRequests = requests?.filter((r) => r.status !== "pending") || [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Pending Transfer Requests</CardTitle>
          <CardDescription>
            Review and approve principal transfer requests
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pendingRequests.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              No pending transfer requests
            </p>
          ) : (
            <div className="space-y-4">
              {pendingRequests.map((request) => (
                <Card key={request.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          <PersonIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">
                            {request.tenant_name}
                          </span>
                          <Badge variant="outline">
                            <AccessTimeIcon className="h-3 w-3 mr-1" />
                            Pending
                          </Badge>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <p className="text-muted-foreground">Current Principal</p>
                            <p className="font-medium">
                              {request.from_principal?.full_name || "None"}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">
                              Requested Principal
                            </p>
                            <p className="font-medium">
                              {request.to_principal.full_name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {request.to_principal.email}
                            </p>
                          </div>
                        </div>

                        {request.reason && (
                          <div className="mt-2">
                            <p className="text-sm text-muted-foreground">Reason</p>
                            <p className="text-sm">{request.reason}</p>
                          </div>
                        )}

                        <p className="text-xs text-muted-foreground">
                          Requested on{" "}
                          {new Date(request.created_at).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => openDialog(request, "approve")}
                          disabled={reviewMutation.isPending}
                        >
                          <CheckCircleIcon className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => openDialog(request, "reject")}
                          disabled={reviewMutation.isPending}
                        >
                          <CancelIcon className="h-4 w-4 mr-1" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Request History</CardTitle>
          <CardDescription>Previously reviewed transfer requests</CardDescription>
        </CardHeader>
        <CardContent>
          {reviewedRequests.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">
              No request history
            </p>
          ) : (
            <div className="space-y-2">
              {reviewedRequests.map((request) => (
                <div
                  key={request.id}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div>
                    <p className="font-medium">{request.tenant_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {request.to_principal.full_name}
                    </p>
                  </div>
                  <Badge
                    variant={
                      request.status === "approved" ? "default" : "destructive"
                    }
                  >
                    {request.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedRequest} onOpenChange={closeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reviewAction === "approve" ? "Approve" : "Reject"} Transfer Request
            </DialogTitle>
            <DialogDescription>
              {reviewAction === "approve"
                ? "This will transfer the principal role and notify all parties."
                : "Provide a reason for rejecting this request."}
            </DialogDescription>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium">Tenant</p>
                <p className="text-sm text-muted-foreground">
                  {selectedRequest.tenant_name}
                </p>
              </div>

              <div>
                <p className="text-sm font-medium">New Principal</p>
                <p className="text-sm text-muted-foreground">
                  {selectedRequest.to_principal.full_name} (
                  {selectedRequest.to_principal.email})
                </p>
              </div>

              {reviewAction === "reject" && (
                <div>
                  <label className="text-sm font-medium">Rejection Reason</label>
                  <Textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Explain why this request is being rejected..."
                    rows={3}
                    required
                  />
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={closeDialog}
              disabled={reviewMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleReview}
              disabled={
                reviewMutation.isPending ||
                (reviewAction === "reject" && !rejectionReason.trim())
              }
              variant={reviewAction === "approve" ? "default" : "destructive"}
            >
              {reviewMutation.isPending
                ? "Processing..."
                : reviewAction === "approve"
                ? "Approve Transfer"
                : "Reject Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
