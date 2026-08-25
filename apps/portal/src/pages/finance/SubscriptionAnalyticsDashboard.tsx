/**
 * Subscription Analytics Dashboard
 * View subscription revenue and analytics
 */

import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ReceiptIcon from "@mui/icons-material/Receipt";
import PercentIcon from "@mui/icons-material/Percent";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { useSubscriptionAnalytics } from "@/hooks/useSubscriptionAnalytics";
import { SUBSCRIPTION_LEDGER_CURRENCY } from "@/lib/platform-billing";
import { exactMoneyDisplayNumber } from "@/lib/exact-money";
import { formatCurrency } from "@/lib/utils";

import Box from "@mui/material/Box";

export default function SubscriptionAnalyticsDashboard() {

  const { revenueTrend, currentMonthCollections, totalCollections, avgInvoice, collectionRate, paymentMethods, currency = SUBSCRIPTION_LEDGER_CURRENCY, error, isLoading } = useSubscriptionAnalytics();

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
  const formatMoney = (amount: unknown) => formatCurrency(amount, currency);
  const maxRevenue = Math.max(
    1,
    ...(revenueTrend ?? []).map((row) => exactMoneyDisplayNumber(row.revenue) ?? 0),
  );
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Subscription Analytics" description="Revenue and subscription metrics" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Collected This Month</CardTitle>
            <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{formatMoney(currentMonthCollections || 0)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Collected</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{formatMoney(totalCollections || 0)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Invoice</CardTitle>
            <ReceiptIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{formatMoney(avgInvoice || 0)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Collection Rate</CardTitle>
            <PercentIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{(collectionRate || 0).toFixed(1)}%</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader><CardTitle>Revenue Trend</CardTitle><CardDescription>Last 6 months</CardDescription></CardHeader>
          <CardContent>
            {revenueTrend && revenueTrend.length > 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {revenueTrend.map((m) => (
                  <Box key={m.month} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Box component="span" sx={{ fontWeight: 500 }}>{m.month}</Box>
                      <span>{formatMoney(m.revenue)}</span>
                    </Box>
                    <Progress value={Math.min(((exactMoneyDisplayNumber(m.revenue) ?? 0) / maxRevenue) * 100, 100)} sx={{ height: 8 }} />
                  </Box>
                ))}
              </Box>
            ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><TrendingUpIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No revenue data</p></Box>)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Payment Methods</CardTitle><CardDescription>By revenue</CardDescription></CardHeader>
          <CardContent>
            {paymentMethods && paymentMethods.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Method</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead></TableRow></TableHeader>
                <TableBody>
                  {paymentMethods.map((pm) => (
                    <TableRow key={pm.method}>
                      <TableCell sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{pm.method}</TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>{formatMoney(pm.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><AttachMoneyIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No payment data</p></Box>)}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
