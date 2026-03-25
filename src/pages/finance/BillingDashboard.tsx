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
import Box from "@mui/material/Box";

interface Invoice { id: string; invoice_number: string; total_amount: number; paid_amount?: number; status: string; due_date: string; created_at: string; }

export default function BillingDashboard() {
  const { t } = useTranslation('pages');
  const { stats, recentActivity, upcomingDue, isLoading, error } = useBillingDashboard();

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
  const typedActivity = (recentActivity || []) as Invoice[];
  const typedUpcoming = (upcomingDue || []) as Invoice[];

  const statusColors: Record<string, string> = { paid: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", overdue: "bg-red-100 text-red-800", cancelled: "bg-gray-100 text-gray-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Billing Dashboard" description="View subscription billing and invoices" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Revenue</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>${(stats?.totalRevenue || 0).toLocaleString()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>This Month</CardTitle>
            <ReceiptIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>${(stats?.thisMonthRevenue || 0).toLocaleString()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
            <PendingActionsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>${(stats?.pendingAmount || 0).toLocaleString()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{stats?.overdueInvoices || 0}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader><CardTitle>Recent Activity</CardTitle><CardDescription>Last 10 invoices</CardDescription></CardHeader>
          <CardContent>
            {typedActivity.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {typedActivity.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell sx={{ fontFamily: 'monospace' }}>{inv.invoice_number}</TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>${inv.total_amount?.toLocaleString()}</TableCell>
                      <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[inv.status] || ""}>{inv.status}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No recent activity</Box>)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Upcoming Due</CardTitle><CardDescription>Due in next 7 days</CardDescription></CardHeader>
          <CardContent>
            {typedUpcoming.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead>Due Date</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead></TableRow></TableHeader>
                <TableBody>
                  {typedUpcoming.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell sx={{ fontFamily: 'monospace' }}>{inv.invoice_number}</TableCell>
                      <TableCell>{format(new Date(inv.due_date), "MMM d, yyyy")}</TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>${((inv.total_amount || 0) - (inv.paid_amount || 0)).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'green.600' }}>✓ No upcoming due invoices</Box>)}
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Invoice Summary</CardTitle></CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalInvoices || 0}</Box><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Invoices</Box></Box>
            <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'green.50', borderRadius: '8px' }}><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats?.paidInvoices || 0}</Box><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Paid</Box></Box>
            <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'orange.50', borderRadius: '8px' }}><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{(stats?.totalInvoices || 0) - (stats?.paidInvoices || 0)}</Box><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Outstanding</Box></Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
