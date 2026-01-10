import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PeopleIcon from "@mui/icons-material/People";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUser } from "@/lib/services/authService";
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
    queryFn: async () => {
      const { data, error } = await supabase
        .from("upgrade_requests")
        .select(`
          *,
          tenant:tenants(name),
          requested_template:plan_templates(name)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
  });

  const handleRequestMutation = useMutation({
    mutationFn: async ({ requestId, action }: { requestId: string; action: 'approve' | 'reject' }) => {
      const user = await getCurrentUser();
      const { error } = await supabase
        .from('upgrade_requests')
        .update({ 
          status: action === 'approve' ? 'approved' : 'rejected',
          reviewed_at: new Date().toISOString(),
          reviewed_by: user?.id
        })
        .eq('id', requestId);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['upgrade-requests'] });
      toast.success(`Request ${variables.action === 'approve' ? 'approved' : 'rejected'} successfully`);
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
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Upgrade Requests</CardTitle>
            <CardDescription>Review and approve customer plan change requests</CardDescription>
          </div>
          <PeopleIcon className="h-5 w-5 text-muted-foreground" />
        </div>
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
                  <TableCell className="font-medium">
                    {request.tenant?.name || "Unknown"}
                  </TableCell>
                  <TableCell>{request.requested_template?.name || "Custom"}</TableCell>
                  <TableCell className="max-w-xs truncate">
                    {request.reason || "—"}
                  </TableCell>
                  <TableCell>{getStatusBadge(request.status)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(request.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    {request.status === "pending" && (
                      <div className="flex items-center gap-1">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="text-green-600"
                          onClick={() => handleRequestMutation.mutate({ requestId: request.id, action: 'approve' })}
                          disabled={handleRequestMutation.isPending}
                        >
                          <CheckCircleIcon className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="text-red-600"
                          onClick={() => handleRequestMutation.mutate({ requestId: request.id, action: 'reject' })}
                          disabled={handleRequestMutation.isPending}
                        >
                          <CancelIcon className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <PeopleIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg mb-2">No pending requests</p>
            <p className="text-sm">Upgrade requests will appear here</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
