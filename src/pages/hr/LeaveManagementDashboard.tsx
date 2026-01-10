/**
 * Leave Management Dashboard
 * View and manage staff leave requests
 */

import EventBusyIcon from "@mui/icons-material/EventBusy";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import CancelIcon from "@mui/icons-material/Cancel";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconButton } from "@mui/material";
import { useLeaveRequests, useApproveLeave, useRejectLeave } from "@/hooks/useLeave";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface LeaveRequest { id: string; staff_id: string; leave_type: string; start_date: string; end_date: string; days_requested: number; reason: string; status: string; created_at: string; staff?: { profiles?: { full_name: string } } }

export default function LeaveManagementDashboard() {
  const { t } = useTranslation('pages');
  const { data: requests, isLoading, error: requestsError } = useLeaveRequests();
  const approveLeave = useApproveLeave();
  const rejectLeave = useRejectLeave();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedRequests = (requests || []) as LeaveRequest[];
  const pending = typedRequests.filter(r => r.status === "pending");
  const approved = typedRequests.filter(r => r.status === "approved");
  const rejected = typedRequests.filter(r => r.status === "rejected");
  const totalDays = typedRequests.reduce((s, r) => s + (r.days_requested || 0), 0);

  const statusColors: Record<string, string> = { pending: "bg-yellow-100 text-yellow-800", approved: "bg-green-100 text-green-800", rejected: "bg-red-100 text-red-800", cancelled: "bg-gray-100 text-gray-800" };
  const typeColors: Record<string, string> = { annual: "bg-blue-100 text-blue-800", sick: "bg-red-100 text-red-800", maternity: "bg-pink-100 text-pink-800", paternity: "bg-cyan-100 text-cyan-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Leave Management" description="View and manage staff leave requests" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
            <EventBusyIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedRequests.length}</div><p className="text-sm text-muted-foreground">{totalDays} days total</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <PendingIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{pending.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{approved.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rejected</CardTitle>
            <CancelIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{rejected.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Leave Requests</CardTitle><CardDescription>{typedRequests.length} requests</CardDescription></CardHeader>
        <CardContent>
          {typedRequests.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Staff</TableHead><TableHead>Type</TableHead><TableHead>Dates</TableHead><TableHead className="text-center">Days</TableHead><TableHead>Reason</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRequests.slice(0, 20).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.staff?.profiles?.full_name || r.staff_id}</TableCell>
                    <TableCell><Badge className={typeColors[r.leave_type] || ""}>{r.leave_type}</Badge></TableCell>
                    <TableCell>{format(new Date(r.start_date), "MMM d")} - {format(new Date(r.end_date), "MMM d")}</TableCell>
                    <TableCell className="text-center">{r.days_requested}</TableCell>
                    <TableCell>{r.reason.slice(0, 30)}{r.reason.length > 30 ? "..." : ""}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[r.status] || ""}>{r.status}</Badge></TableCell>
                    <TableCell className="text-center">
                      {r.status === "pending" && (
                        <div className="flex gap-1 justify-center">
                          <IconButton
                            size="small"
                            className="text-green-600 hover:text-green-700"
                            onClick={() => approveLeave.mutate(r.id)}
                            aria-label="Approve leave"
                          >
                            <CheckCircleIcon className="h-5 w-5" />
                          </IconButton>
                          <IconButton
                            size="small"
                            className="text-red-600 hover:text-red-700"
                            onClick={() => rejectLeave.mutate({ id: r.id, reason: "Denied" })}
                            aria-label="Reject leave"
                          >
                            <CancelIcon className="h-5 w-5" />
                          </IconButton>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><EventBusyIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No leave requests</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
