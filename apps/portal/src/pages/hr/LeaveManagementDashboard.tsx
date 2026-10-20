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

import { IconButton } from "@mui/material";
import { useLeaveRequests, useApproveLeave, useRejectLeave } from "@/hooks/useLeave";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { isLeaveApproved, leaveReasonText, leaveStatusLabel } from "./leaveRequestDisplay";

interface LeaveRequest { id: string; staff_id: string; leave_type: string; start_date: string; end_date: string; days_requested: number | null; reason?: string; reason_category?: string | null; status: string; version?: number; created_at: string; staff?: { profiles?: { full_name: string } } }

export default function LeaveManagementDashboard() {

  const { data: requests, isLoading, error, } = useLeaveRequests();
  const approveLeave = useApproveLeave();
  const rejectLeave = useRejectLeave();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const approved = typedRequests.filter(r => isLeaveApproved(r.status));
  const rejected = typedRequests.filter(r => r.status === "rejected");
  const totalDays = typedRequests.reduce((s, r) => s + (r.days_requested || 0), 0);

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { pending: "warning", approved: "success", partially_approved: "success", rejected: "destructive", cancelled: "outline" };
  const typeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { annual: "secondary", sick: "destructive", maternity: "secondary", paternity: "secondary" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Leave Management" description="View and manage staff leave requests" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Requests</CardTitle>
            <EventBusyIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedRequests.length}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{totalDays} days total</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
            <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{pending.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Approved</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{approved.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Rejected</CardTitle>
            <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{rejected.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Leave Requests</CardTitle><CardDescription>{typedRequests.length} requests</CardDescription></CardHeader>
        <CardContent>
          {typedRequests.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Staff</TableHead><TableHead>Type</TableHead><TableHead>Dates</TableHead><TableHead sx={{ textAlign: 'center' }}>Days</TableHead><TableHead>Reason</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRequests.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{r.staff?.profiles?.full_name || r.staff_id}</TableCell>
                    <TableCell><Badge variant={typeColors[r.leave_type] || "outline"}>{r.leave_type}</Badge></TableCell>
                    <TableCell>{formatDbDate(r.start_date, "MMM d")} - {formatDbDate(r.end_date, "MMM d")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{r.days_requested}</TableCell>
                    <TableCell>{leaveReasonText(r).slice(0, 30)}{leaveReasonText(r).length > 30 ? "..." : ""}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[r.status] || "outline"}>{leaveStatusLabel(r.status)}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {r.status === "pending" && (
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                          <IconButton
                            size="small"
                            sx={{ color: 'success.main', '&:hover': { color: 'success.dark' } }}
                            onClick={() => approveLeave.mutate({ id: r.id, version: r.version })}
                            aria-label="Approve leave"
                          >
                            <CheckCircleIcon sx={{ height: 20, width: 20 }} />
                          </IconButton>
                          <IconButton
                            size="small"
                            sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}
                            onClick={() => rejectLeave.mutate({ id: r.id, version: r.version, reason: "Denied" })}
                            aria-label="Reject leave"
                          >
                            <CancelIcon sx={{ height: 20, width: 20 }} />
                          </IconButton>
                        </Box>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><EventBusyIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No leave requests</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
