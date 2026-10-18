/**
 * Principal Transfer Page
 * Request and manage principal transfers
 */

import SwapHorizIcon from "@mui/icons-material/SwapHoriz";

import PersonIcon from "@mui/icons-material/Person";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCurrentTransferRequest, usePendingTransferRequests, useCancelTransferRequest } from "@/hooks/usePrincipalTransfer";
import { format } from "date-fns";

import Box from "@mui/material/Box";

interface TransferRequest { id: string; new_email?: string; reason?: string; status: string; created_at?: string; requester?: { full_name?: string }; tenant?: { name?: string } }

export default function PrincipalTransferPage() {
  const { data: currentRequest, isLoading, error: currentError, refetch: refetchCurrent } = useCurrentTransferRequest();
  const { data: pendingRequests, isLoading: pendingLoading, error: pendingError, refetch: refetchPending } = usePendingTransferRequests();
  const cancelRequest = useCancelTransferRequest();

  if (isLoading || pendingLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  // INV-TRUTH-001: transfer outages are not "None", "Ready", or zero pending.
  const readError = currentError ?? pendingError;
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchCurrent(), refetchPending()]); }} />;

  const typedPending = (pendingRequests || []) as TransferRequest[];
  // R65: backend returns LOWERCASE status — keys must match or every lookup is
  // undefined (grey badge) and the status comparisons below never fire.
  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { pending: "warning", approved: "success", rejected: "destructive", cancelled: "outline" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Principal Transfer" description="Request or manage principal transfers" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Current Request</CardTitle>
            <SwapHorizIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{currentRequest ? currentRequest.status : "None"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{typedPending.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            {currentRequest?.status === "approved" ? <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} /> : <CancelIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />}
          </CardHeader>
          <CardContent><Badge variant={statusColors[currentRequest?.status || ""] || "outline"}>{currentRequest?.status || "Ready"}</Badge></CardContent>
        </Card>
      </Box>

      {currentRequest && (
        <Card>
          <CardHeader><CardTitle>Your Request</CardTitle><CardDescription>Current transfer request status</CardDescription></CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>New Email</Box><Box component="span" sx={{ fontWeight: 500 }}>{currentRequest.to_principal?.email || "-"}</Box></Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Reason</Box><span>{currentRequest.reason || "-"}</span></Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Status</Box><Badge variant={statusColors[currentRequest.status] || "outline"}>{currentRequest.status}</Badge></Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}><Box component="span" sx={{ color: 'text.secondary' }}>Submitted</Box><span>{currentRequest.created_at ? format(new Date(currentRequest.created_at), "MMM d, yyyy") : "-"}</span></Box>
            {currentRequest.status === "pending" && (
              <Button variant="destructive" onClick={() => cancelRequest.mutate(currentRequest.id)} sx={{ width: '100%', mt: 2 }}>Cancel Request</Button>
            )}
          </CardContent>
        </Card>
      )}

      {typedPending.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Pending Requests</CardTitle><CardDescription>{typedPending.length} awaiting decision</CardDescription></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Tenant</TableHead><TableHead>Requester</TableHead><TableHead>New Email</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPending.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.created_at ? format(new Date(r.created_at), "MMM d") : "-"}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{r.tenant_name || "-"}</TableCell>
                    <TableCell>{r.from_principal?.full_name || "-"}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{r.to_principal?.email || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[r.status] || "outline"}>{r.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
