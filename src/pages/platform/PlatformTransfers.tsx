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

const PlatformTransfers = () => {
  const { data: requests, isLoading, error } = usePendingTransferRequests();
  const decideTransfer = useDecideTransferRequest();

  const handleApprove = (requestId: string) => {
    decideTransfer.mutate({ requestId, decision: "APPROVED", retirePrevious: false });
  };

  const handleDeny = (requestId: string) => {
    decideTransfer.mutate({ requestId, decision: "REJECTED" });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader 
        title="Principal Transfer Requests" 
        description="Approve or deny principal transfers with audit trail" 
      />

      <Card>
        <CardHeader>
          <CardTitle>Pending Approvals</CardTitle>
          <CardDescription>
            {pendingRequests.length} transfer {pendingRequests.length === 1 ? 'request' : 'requests'} awaiting platform review
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {pendingRequests.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <PersonIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No pending transfer requests</p>
            </div>
          ) : (
            pendingRequests.map((request) => (
              <div key={request.id} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold">{request.from_principal?.full_name || "Principal"}</h3>
                    <Badge variant="outline" className="gap-1">
                      <AccessTimeIcon className="h-3 w-3" />
                      {request.status || "Pending"}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {request.tenant_name}: Transfer to {request.to_principal?.full_name || request.to_principal?.email}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Requested {request.created_at ? formatDistanceToNow(new Date(request.created_at), { addSuffix: true }) : "recently"}
                    {request.reason && ` • Reason: ${request.reason}`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => handleDeny(request.id)}
                    disabled={decideTransfer.isPending}
                  >
                    <CancelIcon className="mr-2 h-4 w-4" />
                    Deny
                  </Button>
                  <Button 
                    size="sm"
                    onClick={() => handleApprove(request.id)}
                    disabled={decideTransfer.isPending}
                  >
                    <CheckCircleIcon className="mr-2 h-4 w-4" />
                    Approve
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PlatformTransfers;
