/**
 * Payment Analytics
 * Track payment metrics and revenue trends
 */

import { ErrorState } from "@/components/shared/ErrorState";
import PaymentIcon from "@mui/icons-material/Payment";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { usePaymentAnalytics } from "@/hooks/usePaymentAnalytics";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { formatCurrency as formatMoneyByCode } from "@/lib/utils";

import Box from "@mui/material/Box";

export default function PaymentAnalytics() {

  const { data: metrics, isLoading, error } = usePaymentAnalytics();
  const { formatCurrency: formatTenantMoney } = useTenantConfig();

  // Label what the backend actually summed. /finance/analytics/payments is
  // narrowed to one currency server-side and returns which one; the tenant's
  // configured symbol only agrees with it when no unit change ever happened.
  const formatCurrency = (amount: unknown) =>
    metrics?.currency
      ? formatMoneyByCode(amount, metrics.currency)
      : formatTenantMoney(amount);

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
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
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Payment Analytics"
        description="Track payment metrics and revenue trends"
      />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Revenue</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatCurrency(metrics?.total_collected ?? "0.00")}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Collected to date</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatCurrency(metrics?.total_pending ?? "0.00")}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Awaiting payment</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
              {formatCurrency(metrics?.total_overdue ?? "0.00")}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Past due invoices</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Collection Rate</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
              {(metrics?.collection_rate ?? 0).toFixed(1)}%
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Collected vs invoiced</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Payment Method Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Methods</CardTitle>
          <CardDescription>Revenue breakdown by payment method</CardDescription>
        </CardHeader>
        <CardContent>
          {metrics?.payment_method_breakdown && metrics.payment_method_breakdown.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Method</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Amount</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Transactions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {metrics.payment_method_breakdown.map((method, index) => (
                  <TableRow key={method.method + index}>
                    <TableCell sx={{ fontWeight: 500, textTransform: 'capitalize' }}>
                      {method.method}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      {formatCurrency(method.amount)}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {method.count}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <PaymentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No payment data available</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>
                Payment transactions will appear here once processed
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
