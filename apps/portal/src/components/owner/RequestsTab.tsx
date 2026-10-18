import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PeopleIcon from "@mui/icons-material/People";
import { fetchUpgradeRequests, reviewUpgradeRequest } from "@/lib/api/owner";
import { Box } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface RequestData {
  id: string;
  status: string;
  reason: string | null;
  created_at: string;
  tenant?: { name: string } | null;
  requested_template?: { name: string } | null;
}

export function RequestsTab() {
  const queryClient = useQueryClient();

  const { data: requests, isLoading } = useQuery({
    queryKey: ["upgrade-requests"],
    queryFn: () => fetchUpgradeRequests(),
  });

  const handleRequestMutation = useMutation({
    mutationFn: async ({ requestId, action }: { requestId: string; action: 'approve' | 'reject' }) => {
      await reviewUpgradeRequest(requestId, action);
    },
    onSuccess: (_, variables) => {
      toast.success(`Request ${variables.action === 'approve' ? 'approved' : 'rejected'} successfully`);
      return queryClient.invalidateQueries({ queryKey: ['upgrade-requests'] });
    },
    onError: (error) => {
      toast.error(`Failed to process request: ${error.message}`);
    }
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
      pending: "secondary",
      approved: "default",
      rejected: "destructive",
      cancelled: "outline",
    };
    return <Badge variant={variants[status] || "outline"}>{status}</Badge>;
  };

  if (isLoading) {
    return <div>Loading requests...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <CardTitle>Upgrade Requests</CardTitle>
            <CardDescription>Review and approve customer plan change requests</CardDescription>
          </Box>
          <PeopleIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
        </Box>
      </CardHeader>

      <CardContent>
        {requests && requests.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School</TableHead>
                <TableHead>Requested Plan</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((request: RequestData) => (
                <TableRow key={request.id}>
                  <TableCell sx={{ fontWeight: 500 }}>
                    {request.tenant?.name || "Unknown"}
                  </TableCell>
                  <TableCell>{request.requested_template?.name || "Custom"}</TableCell>
                  <TableCell sx={{ maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {request.reason || "--"}
                  </TableCell>
                  <TableCell>{getStatusBadge(request.status)}</TableCell>
                  <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {new Date(request.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    {request.status === "pending" && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          sx={{ color: 'success.main' }}
                          onClick={() => handleRequestMutation.mutate({ requestId: request.id, action: 'approve' })}
                          disabled={handleRequestMutation.isPending}
                          aria-label={`Approve request from ${request.tenant?.name || "Unknown"}`}
                        >
                          <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          sx={{ color: 'error.main' }}
                          onClick={() => handleRequestMutation.mutate({ requestId: request.id, action: 'reject' })}
                          disabled={handleRequestMutation.isPending}
                          aria-label={`Reject request from ${request.tenant?.name || "Unknown"}`}
                        >
                          <CancelIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      </Box>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ fontSize: '1.125rem', mb: 1 }}>No pending requests</Box>
            <Box component="p" sx={{ fontSize: '0.875rem' }}>Upgrade requests will appear here</Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
