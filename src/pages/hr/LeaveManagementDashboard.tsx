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
import Box from "@mui/material/Box";

interface LeaveRequest { id: string; staff_id: string; leave_type: string; start_date: string; end_date: string; days_requested: number; reason: string; status: string; created_at: string; staff?: { profiles?: { full_name: string } } }

export default function LeaveManagementDashboard() {
  const { t } = useTranslation('pages');
  const { data: requests, isLoading, error: requestsError } = useLeaveRequests();
  const approveLeave = useApproveLeave();
  const rejectLeave = useRejectLeave();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
                {typedRequests.slice(0, 20).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{r.staff?.profiles?.full_name || r.staff_id}</TableCell>
                    <TableCell><Badge className={typeColors[r.leave_type] || ""}>{r.leave_type}</Badge></TableCell>
                    <TableCell>{format(new Date(r.start_date), "MMM d")} - {format(new Date(r.end_date), "MMM d")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{r.days_requested}</TableCell>
                    <TableCell>{r.reason.slice(0, 30)}{r.reason.length > 30 ? "..." : ""}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[r.status] || ""}>{r.status}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {r.status === "pending" && (
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                          <IconButton
                            size="small"
                            sx={{ color: 'success.main', '&:hover': { color: 'success.dark' } }}
                            onClick={() => approveLeave.mutate(r.id)}
                            aria-label="Approve leave"
                          >
                            <CheckCircleIcon sx={{ height: 20, width: 20 }} />
                          </IconButton>
                          <IconButton
                            size="small"
                            sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}
                            onClick={() => rejectLeave.mutate({ id: r.id, reason: "Denied" })}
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
