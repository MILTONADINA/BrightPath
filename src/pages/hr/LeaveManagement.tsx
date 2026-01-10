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

interface LeaveRequest { id: string; leave_type: string; start_date: string; end_date: string; days_requested: number; status: string; reason?: string; }

export default function LeaveManagement() {
  const { t } = useTranslation('pages');
  const { data: allRequests, isLoading, error: allRequestsError } = useLeaveRequests();
  const { data: pending, error: pendingError } = useLeaveRequests("pending");
  const { data: approved, error: approvedError } = useLeaveRequests("approved");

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
  const typedAll = (allRequests || []) as LeaveRequest[];
  const typedPending = (pending || []) as LeaveRequest[];
  const typedApproved = (approved || []) as LeaveRequest[];
  const rejected = typedAll.filter(r => r.status === "rejected");

  const statusColors: Record<string, string> = { pending: "bg-yellow-100 text-yellow-800", approved: "bg-green-100 text-green-800", rejected: "bg-red-100 text-red-800", cancelled: "bg-gray-100 text-gray-800" };
  const typeColors: Record<string, string> = { annual: "bg-blue-100 text-blue-800", sick: "bg-orange-100 text-orange-800", maternity: "bg-pink-100 text-pink-800", paternity: "bg-purple-100 text-purple-800" };

  const renderTable = (requests: LeaveRequest[]) => (
    requests.length > 0 ? (
      <Table>
        <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>From</TableHead><TableHead>To</TableHead><TableHead className="text-center">Days</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
        <TableBody>
          {requests.slice(0, 20).map((req) => (
            <TableRow key={req.id}>
              <TableCell><Badge className={typeColors[req.leave_type] || ""}>{req.leave_type}</Badge></TableCell>
              <TableCell>{format(new Date(req.start_date), "MMM d, yyyy")}</TableCell>
              <TableCell>{format(new Date(req.end_date), "MMM d, yyyy")}</TableCell>
              <TableCell className="text-center font-bold">{req.days_requested}</TableCell>
              <TableCell className="text-center"><Badge className={statusColors[req.status] || ""}>{req.status}</Badge></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    ) : (<div className="text-center py-8 text-muted-foreground">No requests</div>)
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Leave Management" description="View and manage staff leave requests" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
            <EventBusyIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedAll.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <PendingIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{typedPending.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedApproved.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rejected</CardTitle>
            <CancelIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{rejected.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="all" className="space-y-4">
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
    </div>
  );
}
