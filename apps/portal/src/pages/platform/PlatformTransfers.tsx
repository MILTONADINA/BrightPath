/**
 * PlatformTransfers - Principal Transfer Request Management
 * Platform admin interface to approve/deny principal transfers
 */
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PersonIcon from "@mui/icons-material/Person";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { usePendingTransferRequests, useDecideTransferRequest } from "@/hooks/usePrincipalTransfer";
import { TransferRequest } from "@/lib/api/platform";
import { PageHeader } from "@/components/shared/PageHeader";
import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
import { formatDistanceToNow } from "date-fns";
import Box from "@mui/material/Box";
import { useAuth } from "@/contexts/AuthContext";

const PlatformTransfers = () => {
  const canReview = useAuth().hasRole("platform_admin");
  const { data: requests, isLoading, error } = usePendingTransferRequests();
  const decideTransfer = useDecideTransferRequest();

  const handleApprove = (requestId: string, tenantId: string) => {
    decideTransfer.mutate({ requestId, tenantId, decision: "APPROVED" });
  };

  const handleDeny = (requestId: string, tenantId: string) => {
    decideTransfer.mutate({ requestId, tenantId, decision: "REJECTED" });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load transfer requests"
        message="Please try again or contact support."
      />
    );
  }

  const pendingRequests = (requests || []) as TransferRequest[];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader 
        title="Principal Transfer Requests" 
        description={canReview ? "Approve or deny principal transfers with audit trail" : "View principal transfer requests"}
      />

      <Card>
        <CardHeader>
          <CardTitle>Pending Approvals</CardTitle>
          <CardDescription>
            {pendingRequests.length} transfer {pendingRequests.length === 1 ? 'request' : 'requests'} awaiting platform review
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {pendingRequests.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <PersonIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No pending transfer requests</p>
            </Box>
          ) : (
            pendingRequests.map((request) => (
              <Box key={request.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                <Box sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <Box component="h3" sx={{ fontWeight: 600 }}>{request.from_principal?.full_name || "Principal"}</Box>
                    <Badge variant="outline" sx={{ gap: 0.5 }}>
                      <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                      {request.status || "Pending"}
                    </Badge>
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {request.tenant_name}: Transfer to {request.to_principal?.full_name || request.to_principal?.email}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                    Requested {request.created_at ? formatDistanceToNow(new Date(request.created_at), { addSuffix: true }) : "recently"}
                    {request.reason && ` • Reason: ${request.reason}`}
                  </Box>
                </Box>
                {canReview && (
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDeny(request.id, request.tenant_id)}
                      disabled={decideTransfer.isPending}
                    >
                      <CancelIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      Deny
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleApprove(request.id, request.tenant_id)}
                      disabled={decideTransfer.isPending}
                    >
                      <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      Approve
                    </Button>
                  </Box>
                )}
              </Box>
            ))
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default PlatformTransfers;
