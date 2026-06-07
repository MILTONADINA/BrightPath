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

import Box from "@mui/material/Box";

export default function PaymentAnalytics() {

  const { data: metrics, isLoading, } = usePaymentAnalytics();
  const { formatCurrency, error } = useTenantConfig();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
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
              {formatCurrency(metrics?.total_revenue || 0)}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Last 30 days</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Transactions</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {metrics?.total_transactions?.toLocaleString() || 0}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Total processed</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Success Rate</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {metrics?.success_rate?.toFixed(1) || 0}%
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Successful payments</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Failed</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>
              {metrics?.failed_transactions || 0}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Failed transactions</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Gateway Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Gateways</CardTitle>
          <CardDescription>Revenue breakdown by payment method</CardDescription>
        </CardHeader>
        <CardContent>
          {metrics?.by_gateway && metrics.by_gateway.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Gateway</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Revenue</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Transactions</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Success Rate</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Avg. Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {metrics.by_gateway.map((gateway, index) => (
                  <TableRow key={gateway.gateway_name + index}>
                    <TableCell sx={{ fontWeight: 500, textTransform: 'capitalize' }}>
                      {gateway.gateway_name}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      {formatCurrency(gateway.revenue)}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {gateway.transaction_count}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Box
                        component="span"
                        aria-label={`Success rate ${gateway.success_rate.toFixed(1)} percent, ${gateway.success_rate >= 90 ? 'healthy' : gateway.success_rate >= 70 ? 'warning' : 'critical'}`}
                        sx={{
                          fontWeight: 600,
                          color:
                            gateway.success_rate >= 90
                              ? 'success.main'
                              : gateway.success_rate >= 70
                              ? 'warning.main'
                              : 'error.main',
                        }}
                      >
                        {gateway.success_rate.toFixed(1)}%
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      {formatCurrency(gateway.avg_transaction_value)}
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

      {/* Recent Trend */}
      {metrics?.trend && metrics.trend.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Daily Trend</CardTitle>
            <CardDescription>Revenue and transactions over time</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Revenue</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Transactions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {metrics.trend.slice(-10).map((day) => (
                  <TableRow key={day.date}>
                    <TableCell>{day.date}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      {formatCurrency(day.revenue)}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{day.transactions}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
