/**
 * Principal Transfer Page
 * Request and manage principal transfers
 */

import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCurrentTransferRequest, usePendingTransferRequests, useCancelTransferRequest } from "@/hooks/usePrincipalTransfer";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface TransferRequest { id: string; new_email?: string; reason?: string; status: string; created_at?: string; requester?: { full_name?: string }; tenant?: { name?: string } }

export default function PrincipalTransferPage() {
  const { t } = useTranslation('pages');
  const { data: currentRequest, isLoading, error: currentRequestError } = useCurrentTransferRequest();
  const { data: pendingRequests, isLoading: pendingRequestsLoading, error: pendingRequestsError } = usePendingTransferRequests();
  const cancelRequest = useCancelTransferRequest();

  if (isLoading && pendingLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }

  const typedPending = (pendingRequests || []) as TransferRequest[];
  const statusColors: Record<string, string> = { PENDING: "bg-yellow-100 text-yellow-800", APPROVED: "bg-green-100 text-green-800", REJECTED: "bg-red-100 text-red-800", CANCELLED: "bg-gray-100 text-gray-800" };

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
            {currentRequest?.status === "APPROVED" ? <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} /> : <CancelIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />}
          </CardHeader>
          <CardContent><Badge className={statusColors[currentRequest?.status || ""] || "bg-gray-100"}>{currentRequest?.status || "Ready"}</Badge></CardContent>
        </Card>
      </Box>

      {currentRequest && (
        <Card>
          <CardHeader><CardTitle>Your Request</CardTitle><CardDescription>Current transfer request status</CardDescription></CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>New Email</Box><Box component="span" sx={{ fontWeight: 500 }}>{currentRequest.new_email}</Box></Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Reason</Box><span>{currentRequest.reason || "-"}</span></Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Status</Box><Badge className={statusColors[currentRequest.status] || ""}>{currentRequest.status}</Badge></Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}><Box component="span" sx={{ color: 'text.secondary' }}>Submitted</Box><span>{currentRequest.created_at ? format(new Date(currentRequest.created_at), "MMM d, yyyy") : "-"}</span></Box>
            {currentRequest.status === "PENDING" && (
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
                    <TableCell sx={{ fontWeight: 500 }}>{r.tenant?.name || "-"}</TableCell>
                    <TableCell>{r.requester?.full_name || "-"}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{r.new_email || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[r.status] || ""}>{r.status}</Badge></TableCell>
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
