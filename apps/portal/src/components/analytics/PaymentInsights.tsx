import Box from '@mui/material/Box';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePaymentAnalytics } from '@/hooks/usePaymentAnalytics';
import { PaymentInsightsSummary } from './PaymentInsightsSummary';
import {
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import { formatNumber } from '@/lib/utils/time';
import { formatCurrency as formatMoneyByCode } from '@/lib/utils';
import { divideExactMoneyByInteger, exactMoneyDisplayNumber } from '@/lib/exact-money';
import { ErrorState } from '@/components/shared/ErrorState';

interface PaymentInsightsProps {
  startDate?: Date;
  endDate?: Date;
  timezone?: string;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export function PaymentInsights({ startDate, endDate, timezone }: PaymentInsightsProps) {
  const { data: paymentData, isLoading, error, refetch } = usePaymentAnalytics(startDate, endDate, timezone);

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ p: 6, textAlign: 'center' }}>
          <Box
            sx={{
              height: 32,
              width: 32,
              border: 4,
              borderColor: 'primary.main',
              borderTop: '4px solid transparent',
              borderRadius: '50%',
              mx: 'auto',
              animation: 'spin 1s linear infinite',
            }}
          />
          <Box component="p" sx={{ mt: 2, color: 'text.secondary' }}>
            Loading payment analytics...
          </Box>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <ErrorState error={error} title="Payment analytics unavailable" retry={() => void refetch()} />
      </Card>
    );
  }

  if (!paymentData) {
    return null;
  }

  const {
    currency,
    total_collected,
    total_pending,
    total_overdue,
    collection_rate,
    avg_payment_time_days,
    payment_method_breakdown,
  } = paymentData;

  const methods = payment_method_breakdown ?? [];
  const totalTransactions = methods.reduce((sum, m) => sum + m.count, 0);

  // Label what the backend summed. This panel used to hard-code en-US/USD, so
  // a Kenyan school's collections were rendered "$1,250,000" — roughly a 130x
  // misstatement of a KES figure. The endpoint narrows its aggregate to one
  // currency and returns which; there is no reason to guess.
  const formatCurrency = (amount: unknown) =>
    currency ? formatMoneyByCode(amount, currency) : 'Currency unavailable';

  // Prepare pie chart data (revenue distribution by payment method)
  const pieData = methods.map((m) => ({
    name: m.method,
    value: exactMoneyDisplayNumber(m.amount) ?? 0,
    count: m.count,
  }));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PaymentInsightsSummary
        totalCollected={total_collected}
        totalPending={total_pending}
        totalOverdue={total_overdue}
        totalTransactions={totalTransactions}
        collectionRate={collection_rate}
        averagePaymentTimeDays={avg_payment_time_days}
        formatCurrency={formatCurrency}
      />

      {methods.length > 0 ? (
        <>
          {/* Charts */}
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
            }}
          >
            {/* Revenue by Payment Method - Pie Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Revenue by Payment Method</CardTitle>
                <CardDescription>Distribution of collected revenue across methods</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) =>
                        `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`
                      }
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatCurrency(value)}
                      contentStyle={{
                        backgroundColor: 'hsl(var(--background))',
                        border: '1px solid hsl(var(--border))',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Transactions by Payment Method - Bar Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Transactions by Method</CardTitle>
                <CardDescription>Number of completed payments per method</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={methods}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="method" />
                    <YAxis allowDecimals={false} />
                    <Tooltip
                      formatter={(value) =>
                        formatNumber(typeof value === 'number' ? value : Number(value ?? 0)) // justified: Recharts count-tooltip display only; no monetary arithmetic follows
                      }
                      contentStyle={{
                        backgroundColor: 'hsl(var(--background))',
                        border: '1px solid hsl(var(--border))',
                      }}
                    />
                    <Bar dataKey="count" fill="#3b82f6">
                      {methods.map((entry, index) => (
                        <Cell key={`cell-${entry.method}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </Box>

          {/* Method Details Table */}
          <Card>
            <CardHeader>
              <CardTitle>Payment Method Details</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ overflowX: 'auto' }}>
                <Box component="table" sx={{ width: '100%', fontSize: '0.875rem' }}>
                  <Box component="thead">
                    <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                      <Box component="th" sx={{ textAlign: 'left', py: 1 }}>
                        Method
                      </Box>
                      <Box component="th" sx={{ textAlign: 'right', py: 1 }}>
                        Revenue
                      </Box>
                      <Box component="th" sx={{ textAlign: 'right', py: 1 }}>
                        Transactions
                      </Box>
                      <Box component="th" sx={{ textAlign: 'right', py: 1 }}>
                        Avg. Value
                      </Box>
                    </Box>
                  </Box>
                  <Box component="tbody">
                    {methods.map((method) => (
                      <Box
                        component="tr"
                        key={method.method}
                        sx={{ borderBottom: 1, borderColor: 'divider' }}
                      >
                        <Box
                          component="td"
                          sx={{
                            py: 1,
                            fontWeight: 500,
                            textTransform: 'capitalize',
                          }}
                        >
                          {method.method}
                        </Box>
                        <Box component="td" sx={{ textAlign: 'right' }}>
                          {formatCurrency(method.amount)}
                        </Box>
                        <Box component="td" sx={{ textAlign: 'right' }}>
                          {formatNumber(method.count)}
                        </Box>
                        <Box component="td" sx={{ textAlign: 'right' }}>
                          {formatCurrency(
                            divideExactMoneyByInteger(method.amount, method.count) ?? '0'
                          )}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
            <Box component="p">No payment transactions yet</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>
              Payment method insights will appear here once payments are processed.
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
