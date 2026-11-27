/**
 * Payment Analytics
 * Track payment metrics and revenue trends
 */

import { ErrorState } from "@/components/shared/ErrorState";
import PaymentIcon from "@mui/icons-material/Payment";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

/** One row of the payment-method table; the amount stays the backend's exact decimal, formatted. */
type PaymentMethodRow = { key: string; method: string; amount: string; count: number };
import { useTheme } from "@mui/material/styles";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { ChartWithTable, StatusChip } from "@/components/ux";
import { usePaymentAnalytics } from "@/hooks/usePaymentAnalytics";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { formatCurrency as formatMoneyByCode } from "@/lib/utils";

import Box from "@mui/material/Box";

export default function PaymentAnalytics() {

  const theme = useTheme();
  const { data: metrics, isLoading, error } = usePaymentAnalytics();
  const { formatCurrency: formatTenantMoney } = useTenantConfig();

  // Label what the backend actually summed. /finance/analytics/payments is
  // narrowed to one currency server-side and returns which one; the tenant's
  // configured symbol only agrees with it when no unit change ever happened.
  const formatCurrency = (amount: unknown) =>
    metrics?.currency
      ? formatMoneyByCode(amount, metrics.currency)
      : formatTenantMoney(amount);

  // Amounts are decimal strings in ONE currency (narrowed server-side); the
  // chart draws transaction counts, so no money value is converted to float.
  const methodRows: PaymentMethodRow[] = (metrics?.payment_method_breakdown ?? []).map((m, index) => ({
    key: `${m.method}-${index}`,
    method: m.method,
    amount: formatCurrency(m.amount),
    count: Number(m.count) || 0, // justified: transaction count; amount is formatted exactly above
  }));
  const methodSummary = methodRows
    .map((r) => `${r.method}: ${r.count} transactions, ${r.amount}`)
    .join('; ');

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} aria-label="Loading payment analytics" />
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
            <PaymentIcon aria-hidden="true" sx={{ height: 16, width: 16, color: 'text.secondary' }} />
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
            <TrendingUpIcon aria-hidden="true" sx={{ height: 16, width: 16, color: 'text.secondary' }} />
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
            <StatusChip tone="error" label="Overdue" size="small" />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatCurrency(metrics?.total_overdue ?? "0.00")}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Past due invoices</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <StatusChip tone="info" label="Collection Rate" size="small" />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {(metrics?.collection_rate ?? 0).toFixed(1)}%
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Collected vs invoiced</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Payment Method Breakdown (FR-001: the chart always has its table) */}
      <Card>
        <CardHeader>
          <CardDescription>Revenue breakdown by payment method</CardDescription>
        </CardHeader>
        <CardContent>
          {methodRows.length > 0 ? (
            <ChartWithTable<PaymentMethodRow>
              title="Payment Methods"
              summary={methodSummary}
              chart={
                <Box sx={{ width: '100%', height: 240 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={methodRows}>
                      <XAxis dataKey="method" />
                      <YAxis allowDecimals={false} />
                      <Bar dataKey="count" fill={theme.palette.primary.main} />
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              }
              columns={[
                { key: 'method', label: 'Method' },
                { key: 'amount', label: 'Amount', numeric: true },
                { key: 'count', label: 'Transactions', numeric: true },
              ]}
              rows={methodRows}
              rowKey={(r) => r.key}
            />
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <PaymentIcon aria-hidden="true" sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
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
