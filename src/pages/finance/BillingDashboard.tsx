/**
 * Billing Dashboard
 * View subscription billing and invoices
 */

import ReceiptIcon from "@mui/icons-material/Receipt";
import { ErrorState } from "@/components/shared/ErrorState";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import PendingActionsIcon from "@mui/icons-material/PendingActions";
import WarningIcon from "@mui/icons-material/Warning";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useBillingDashboard } from "@/hooks/useBillingDashboard";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Invoice { id: string; invoice_number: string; total_amount: number; paid_amount?: number; status: string; due_date: string; created_at: string; }

export default function BillingDashboard() {
  const { t } = useTranslation('pages');
  const { stats, recentActivity, upcomingDue, isLoading, error } = useBillingDashboard();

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
  const typedActivity = (recentActivity || []) as Invoice[];
  const typedUpcoming = (upcomingDue || []) as Invoice[];

  const statusColors: Record<string, string> = { paid: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", overdue: "bg-red-100 text-red-800", cancelled: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Billing Dashboard" description="View subscription billing and invoices" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">${(stats?.totalRevenue || 0).toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">This Month</CardTitle>
            <ReceiptIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">${(stats?.thisMonthRevenue || 0).toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <PendingActionsIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">${(stats?.pendingAmount || 0).toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <WarningIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{stats?.overdueInvoices || 0}</div></CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Recent Activity</CardTitle><CardDescription>Last 10 invoices</CardDescription></CardHeader>
          <CardContent>
            {typedActivity.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {typedActivity.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-mono">{inv.invoice_number}</TableCell>
                      <TableCell className="text-right">${inv.total_amount?.toLocaleString()}</TableCell>
                      <TableCell className="text-center"><Badge className={statusColors[inv.status] || ""}>{inv.status}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (<div className="text-center py-8 text-muted-foreground">No recent activity</div>)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Upcoming Due</CardTitle><CardDescription>Due in next 7 days</CardDescription></CardHeader>
          <CardContent>
            {typedUpcoming.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead>Due Date</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                <TableBody>
                  {typedUpcoming.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-mono">{inv.invoice_number}</TableCell>
                      <TableCell>{format(new Date(inv.due_date), "MMM d, yyyy")}</TableCell>
                      <TableCell className="text-right">${((inv.total_amount || 0) - (inv.paid_amount || 0)).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (<div className="text-center py-8 text-green-600">✓ No upcoming due invoices</div>)}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Invoice Summary</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="text-center p-4 bg-muted rounded-lg"><div className="text-2xl font-bold">{stats?.totalInvoices || 0}</div><div className="text-sm text-muted-foreground">Total Invoices</div></div>
            <div className="text-center p-4 bg-green-50 rounded-lg"><div className="text-2xl font-bold text-green-600">{stats?.paidInvoices || 0}</div><div className="text-sm text-muted-foreground">Paid</div></div>
            <div className="text-center p-4 bg-orange-50 rounded-lg"><div className="text-2xl font-bold text-orange-600">{(stats?.totalInvoices || 0) - (stats?.paidInvoices || 0)}</div><div className="text-sm text-muted-foreground">Outstanding</div></div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
