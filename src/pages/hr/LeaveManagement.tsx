/**
 * Leave Management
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLeaveRequests } from "@/hooks/useLeave";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface LeaveRequest { id: string; leave_type: string; start_date: string; end_date: string; days_requested: number; status: string; reason?: string; }

export default function LeaveManagement() {
  const { t } = useTranslation('pages');
  const { data: allRequests, isLoading, error: allRequestsError } = useLeaveRequests();
  const { data: pending, error: pendingError } = useLeaveRequests("pending");
  const { data: approved, error: approvedError } = useLeaveRequests("approved");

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
  const typedAll = (allRequests || []) as LeaveRequest[];
  const typedPending = (pending || []) as LeaveRequest[];
  const typedApproved = (approved || []) as LeaveRequest[];
  const rejected = typedAll.filter(r => r.status === "rejected");

  const statusColors: Record<string, string> = { pending: "bg-yellow-100 text-yellow-800", approved: "bg-green-100 text-green-800", rejected: "bg-red-100 text-red-800", cancelled: "bg-gray-100 text-gray-800" };
  const typeColors: Record<string, string> = { annual: "bg-blue-100 text-blue-800", sick: "bg-orange-100 text-orange-800", maternity: "bg-pink-100 text-pink-800", paternity: "bg-purple-100 text-purple-800" };

  const renderTable = (requests: LeaveRequest[]) => (
    requests.length > 0 ? (
      <Table>
        <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>From</TableHead><TableHead>To</TableHead><TableHead sx={{ textAlign: 'center' }}>Days</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
        <TableBody>
          {requests.slice(0, 20).map((req) => (
            <TableRow key={req.id}>
              <TableCell><Badge className={typeColors[req.leave_type] || ""}>{req.leave_type}</Badge></TableCell>
              <TableCell>{format(new Date(req.start_date), "MMM d, yyyy")}</TableCell>
              <TableCell>{format(new Date(req.end_date), "MMM d, yyyy")}</TableCell>
              <TableCell sx={{ textAlign: 'center', fontWeight: 700 }}>{req.days_requested}</TableCell>
              <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[req.status] || ""}>{req.status}</Badge></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No requests</Box>)
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Leave Management" description="View and manage staff leave requests" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Requests</CardTitle>
            <EventBusyIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedAll.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
            <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{typedPending.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Approved</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedApproved.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Rejected</CardTitle>
            <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{rejected.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="all" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="all">All</TabsTrigger><TabsTrigger value="pending">Pending</TabsTrigger><TabsTrigger value="approved">Approved</TabsTrigger></TabsList>

        <TabsContent value="all">
          <Card>
            <CardHeader><CardTitle>All Requests</CardTitle><CardDescription>{typedAll.length} requests</CardDescription></CardHeader>
            <CardContent>{renderTable(typedAll)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pending">
          <Card>
            <CardHeader><CardTitle>Pending Requests</CardTitle><CardDescription>{typedPending.length} requests</CardDescription></CardHeader>
            <CardContent>{renderTable(typedPending)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approved">
          <Card>
            <CardHeader><CardTitle>Approved Requests</CardTitle><CardDescription>{typedApproved.length} requests</CardDescription></CardHeader>
            <CardContent>{renderTable(typedApproved)}</CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
