import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Check, X, Clock, Building2, Users, CreditCard } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";

interface TenantRow {
  id: string;
  name: string;
  country_code: string | null;
  tier: string;
  active: boolean;
  created_at: string;
  schools: { count: number }[] | null;
}

interface TransferRequestRow {
  id: string;
  new_email: string;
  reason: string | null;
  created_at: string;
  tenant: { name: string } | null;
  requester: { full_name: string } | null;
}

export function VendorDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tenants, isLoading: tenantsLoading } = useQuery<TenantRow[]>({
    queryKey: ['vendor-tenants'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tenants')
        .select(`
          *,
          schools:schools(count)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as TenantRow[];
    },
  });

  const { data: transferRequests, isLoading: requestsLoading } = useQuery<TransferRequestRow[]>({
    queryKey: ['transfer-requests'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('principal_transfer_requests')
        .select(`
          *,
          tenant:tenants(name),
          requester:profiles!requested_by(full_name)
        `)
        .eq('status', 'PENDING')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as TransferRequestRow[];
    },
  });

  const approveTransfer = useMutation({
    mutationFn: async (requestId: string) => {
      const { data, error } = await supabase.functions.invoke('handle-principal-transfer', {
        body: { requestId, action: 'approve' },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transfer-requests'] });
      toast({
        title: 'Transfer approved',
        description: 'Principal transfer has been approved successfully',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to approve transfer',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const rejectTransfer = useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await supabase
        .from('principal_transfer_requests')
        .update({
          status: 'REJECTED',
          decided_by: (await supabase.auth.getUser()).data.user?.id,
          decided_at: new Date().toISOString(),
        })
        .eq('id', requestId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transfer-requests'] });
      toast({
        title: 'Transfer rejected',
        description: 'Principal transfer request has been rejected',
      });
    },
  });

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Tenants</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tenants?.length || 0}</div>
            <p className="text-xs text-muted-foreground">Active schools</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Pending Transfers</CardTitle>
            <Clock className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{transferRequests?.length || 0}</div>
            <p className="text-xs text-muted-foreground">Awaiting approval</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Revenue (MTD)</CardTitle>
            <CreditCard className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">$12,450</div>
            <p className="text-xs text-muted-foreground">+20% from last month</p>
          </CardContent>
        </Card>
      </div>

      {/* Transfer Requests */}
      {transferRequests && transferRequests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Principal Transfer Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School</TableHead>
                  <TableHead>Requested By</TableHead>
                  <TableHead>New Principal Email</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transferRequests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="font-medium">{request.tenant?.name}</TableCell>
                    <TableCell>{request.requester?.full_name}</TableCell>
                    <TableCell>{request.new_email}</TableCell>
                    <TableCell className="max-w-xs truncate">{request.reason}</TableCell>
                    <TableCell>{new Date(request.created_at).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => approveTransfer.mutate(request.id)}
                          disabled={approveTransfer.isPending}
                        >
                          <Check className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => rejectTransfer.mutate(request.id)}
                          disabled={rejectTransfer.isPending}
                        >
                          <X className="h-4 w-4 mr-1" />
                          Reject
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Tenants List */}
      <Card>
        <CardHeader>
          <CardTitle>All Tenants</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School Name</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>Tier</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Schools</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenants?.map((tenant) => (
                <TableRow key={tenant.id}>
                  <TableCell className="font-medium">{tenant.name}</TableCell>
                  <TableCell>{tenant.country_code}</TableCell>
                  <TableCell>
                    <Badge>{tenant.tier}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={tenant.active ? "default" : "secondary"}>
                      {tenant.active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>{new Date(tenant.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>{tenant.schools?.[0]?.count || 0}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
