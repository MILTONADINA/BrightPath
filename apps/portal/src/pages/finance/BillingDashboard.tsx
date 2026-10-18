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
import { useBillingDashboard, type BillingInvoice } from "@/hooks/useBillingDashboard";
import { formatCurrency } from "@/lib/utils";
import { formatBillingAmounts } from "@/lib/billing-currency";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

export default function BillingDashboard() {
  const { stats, recentActivity, upcomingDue, isLoading, error } = useBillingDashboard();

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
  // Rows come from /finance/subscription-invoices/{recent,upcoming}, whose only
  // projection is invoiceDto (finance-subscriptions.service.ts): it returns
  // { id, tenant_id, invoice_number, amount, currency, status, due_date,
  // paid_date } — there is no total_amount/paid_amount/created_at on the wire. A
  // local interface here claimed those names, so Recent Activity showed a bare
  // "$" with no number and Upcoming Due showed "$0", both with a blank Invoice
  // column.
  const typedActivity: BillingInvoice[] = recentActivity || [];
  const typedUpcoming: BillingInvoice[] = upcomingDue || [];

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { paid: "success", pending: "warning", overdue: "destructive", cancelled: "outline" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Billing Dashboard" description="View subscription billing and invoices" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Revenue</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{formatBillingAmounts(stats?.amountsByCurrency, "totalRevenue")}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>This Month</CardTitle>
            <ReceiptIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{formatBillingAmounts(stats?.amountsByCurrency, "thisMonthRevenue")}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
            <PendingActionsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{formatBillingAmounts(stats?.amountsByCurrency, "pendingAmount")}</Box></CardContent>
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
                      <TableCell sx={{ fontFamily: 'monospace' }}>{inv.invoice_number ?? '—'}</TableCell>
                      {/* Using "$" here mislabeled real KES/NGN subscription
                          invoices as US-dollar debts. */}
                      <TableCell sx={{ textAlign: 'right' }}>{formatCurrency(inv.amount || 0, inv.currency)}</TableCell>
                      <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[inv.status] || "outline"}>{inv.status}</Badge></TableCell>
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
                      <TableCell sx={{ fontFamily: 'monospace' }}>{inv.invoice_number ?? '—'}</TableCell>
                      <TableCell>{formatDbDate(inv.due_date, "MMM d, yyyy")}</TableCell>
                      {/* /upcoming already excludes status='paid'; the DTO carries no
                          paid_amount, so the amount due IS the invoice amount. */}
                      <TableCell sx={{ textAlign: 'right' }}>{formatCurrency(inv.amount || 0, inv.currency)}</TableCell>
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
