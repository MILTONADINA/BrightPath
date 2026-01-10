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

interface TransferRequest { id: string; new_email?: string; reason?: string; status: string; created_at?: string; requester?: { full_name?: string }; tenant?: { name?: string } }

export default function PrincipalTransferPage() {
  const { t } = useTranslation('pages');
  const { data: currentRequest, isLoading, error: currentRequestError } = useCurrentTransferRequest();
  const { data: pendingRequests, isLoading: pendingRequestsLoading, error: pendingRequestsError } = usePendingTransferRequests();
  const cancelRequest = useCancelTransferRequest();

  if (isLoading && pendingLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const typedPending = (pendingRequests || []) as TransferRequest[];
  const statusColors: Record<string, string> = { PENDING: "bg-yellow-100 text-yellow-800", APPROVED: "bg-green-100 text-green-800", REJECTED: "bg-red-100 text-red-800", CANCELLED: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Principal Transfer" description="Request or manage principal transfers" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Request</CardTitle>
            <SwapHorizIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold">{currentRequest ? currentRequest.status : "None"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <PersonIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{typedPending.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            {currentRequest?.status === "APPROVED" ? <CheckCircleIcon className="h-4 w-4 text-green-500" /> : <CancelIcon className="h-4 w-4 text-gray-500" />}
          </CardHeader>
          <CardContent><Badge className={statusColors[currentRequest?.status || ""] || "bg-gray-100"}>{currentRequest?.status || "Ready"}</Badge></CardContent>
        </Card>
      </div>

      {currentRequest && (
        <Card>
          <CardHeader><CardTitle>Your Request</CardTitle><CardDescription>Current transfer request status</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">New Email</span><span className="font-medium">{currentRequest.new_email}</span></div>
            <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Reason</span><span>{currentRequest.reason || "-"}</span></div>
            <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Status</span><Badge className={statusColors[currentRequest.status] || ""}>{currentRequest.status}</Badge></div>
            <div className="flex justify-between py-2"><span className="text-muted-foreground">Submitted</span><span>{currentRequest.created_at ? format(new Date(currentRequest.created_at), "MMM d, yyyy") : "-"}</span></div>
            {currentRequest.status === "PENDING" && (
              <Button variant="destructive" onClick={() => cancelRequest.mutate(currentRequest.id)} className="w-full mt-4">Cancel Request</Button>
            )}
          </CardContent>
        </Card>
      )}

      {typedPending.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Pending Requests</CardTitle><CardDescription>{typedPending.length} awaiting decision</CardDescription></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Tenant</TableHead><TableHead>Requester</TableHead><TableHead>New Email</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPending.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.created_at ? format(new Date(r.created_at), "MMM d") : "-"}</TableCell>
                    <TableCell className="font-medium">{r.tenant?.name || "-"}</TableCell>
                    <TableCell>{r.requester?.full_name || "-"}</TableCell>
                    <TableCell className="font-mono">{r.new_email || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[r.status] || ""}>{r.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
