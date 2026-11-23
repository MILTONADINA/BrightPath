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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/useToast";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Box } from "@mui/material";
import { partitionRequests } from "./transferRequestHelpers";

/** A review names the tenant that owns the request: the backend route is predicated on { id, tenant_id }. */
interface ReviewInput {
  requestId: string;
  tenantId: string;
  action: "approve" | "reject";
  reason?: string;
}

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
    mutationFn: async ({ requestId, tenantId, action, reason }: ReviewInput) => {
      return reviewTransferRequest(requestId, {
        tenant_id: tenantId,
        action,
        reason,
      });
    },
    onSuccess: (result, variables) => {
      toast({
        title: variables.action === "approve" ? "Transfer Approved" : "Transfer Rejected",
        description: result.message,
      });
      void queryClient.invalidateQueries({ queryKey: ["principal-transfer-requests"] });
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
      tenantId: selectedRequest.tenant_id,
      action: reviewAction,
      reason: reviewAction === "reject" ? rejectionReason : undefined,
    });
  };

  if (isLoading) {
    return <LoadingSpinner />;
  }

  const { pendingRequests, reviewedRequests } = partitionRequests(requests);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <CardTitle>Pending Transfer Requests</CardTitle>
          <CardDescription>
            Review and approve principal transfer requests
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pendingRequests.length === 0 ? (
            <Box component="p" sx={{ color: 'text.secondary', textAlign: 'center', py: 4 }}>
              No pending transfer requests
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {pendingRequests.map((request) => (
                <Card key={request.id}>
                  <CardContent sx={{ pt: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <Box component="span" sx={{ fontWeight: 500 }}>
                            {request.tenant_name}
                          </Box>
                          <Badge variant="outline">
                            <AccessTimeIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                            Pending
                          </Badge>
                        </Box>

                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, fontSize: '0.875rem' }}>
                          <div>
                            <Box component="p" sx={{ color: 'text.secondary' }}>Current Principal</Box>
                            <Box component="p" sx={{ fontWeight: 500 }}>
                              {request.from_principal?.full_name || "None"}
                            </Box>
                          </div>
                          <div>
                            <Box component="p" sx={{ color: 'text.secondary' }}>
                              Requested Principal
                            </Box>
                            <Box component="p" sx={{ fontWeight: 500 }}>
                              {request.to_principal.full_name}
                            </Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                              {request.to_principal.email}
                            </Box>
                          </div>
                        </Box>

                        {request.reason && (
                          <Box sx={{ mt: 1 }}>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Reason</Box>
                            <Box component="p" sx={{ fontSize: '0.875rem' }}>{request.reason}</Box>
                          </Box>
                        )}

                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          Requested on{" "}
                          {new Date(request.created_at).toLocaleDateString()}
                        </Box>
                      </Box>

                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                          size="sm"
                          onClick={() => openDialog(request, "approve")}
                          disabled={reviewMutation.isPending}
                        >
                          <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => openDialog(request, "reject")}
                          disabled={reviewMutation.isPending}
                        >
                          <CancelIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                          Reject
                        </Button>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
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
            <Box component="p" sx={{ color: 'text.secondary', textAlign: 'center', py: 2 }}>
              No request history
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {reviewedRequests.map((request) => (
                <Box
                  key={request.id}
                  sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
                >
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>{request.tenant_name}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {request.to_principal.full_name}
                    </Box>
                  </div>
                  <Badge
                    variant={
                      request.status === "approved" ? "default" : "destructive"
                    }
                  >
                    {request.status}
                  </Badge>
                </Box>
              ))}
            </Box>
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
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Tenant</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {selectedRequest.tenant_name}
                </Box>
              </div>

              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>New Principal</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {selectedRequest.to_principal.full_name} (
                  {selectedRequest.to_principal.email})
                </Box>
              </div>

              {reviewAction === "reject" && (
                <div>
                  <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Rejection Reason</Box>
                  <Textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Explain why this request is being rejected..."
                    rows={3}
                    required
                  />
                </div>
              )}
            </Box>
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
    </Box>
  );
}
