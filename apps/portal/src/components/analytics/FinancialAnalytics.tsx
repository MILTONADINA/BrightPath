import Box from '@mui/material/Box';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { TrendChart } from './TrendChart';
import { FeeCollectionCard } from './FeeCollectionCard';
import { InvoiceSummaryCard } from './InvoiceSummaryCard';
import {
  useMonthlyRevenueTrend,
  useMonthlyCollectedRevenue,
  usePaymentAnalyticsSummary,
} from '@/hooks/useFinanceAnalytics';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import { formatCurrency as formatMoneyByCode } from '@/lib/utils';
import { exactMoneyDisplayNumber } from '@/lib/exact-money';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { PlanGate } from '@/components/auth/PlanGate';

/** "2026-04" -> "Apr" (falls back to the raw value when unparseable). */
function monthLabel(ym: string): string {
  const parts = ym?.split('-');
  if (!parts || parts.length < 2) return ym ?? '';
  const monthIdx = Number(parts[1]) - 1;
  if (Number.isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) return ym;
  return new Date(2000, monthIdx, 1).toLocaleString('en', { month: 'short' });
}

export function FinancialAnalytics() {
  const { formatCurrency: formatTenantMoney } = useTenantConfig();
  const {
    data: monthly,
    isLoading: monthlyLoading,
    error: monthlyError,
    refetch: refetchMonthly,
  } = useMonthlyRevenueTrend();
  const {
    data: payments,
    isLoading: paymentsLoading,
    error: paymentsError,
    refetch: refetchPayments,
  } = usePaymentAnalyticsSummary();
  const {
    data: monthlyCollections,
    isLoading: collectionsLoading,
    error: collectionsError,
    refetch: refetchCollections,
  } = useMonthlyCollectedRevenue();

  if (
    monthlyLoading ||
    paymentsLoading ||
    collectionsLoading
  ) {
    return <LoadingSpinner />;
  }

  const error = monthlyError ?? paymentsError ?? collectionsError;
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load financial analytics"
        message="Financial figures are unavailable. Retry before using this dashboard."
        retry={() => {
          void Promise.all([
            refetchMonthly(),
            refetchPayments(),
            refetchCollections(),
          ]);
        }}
      />
    );
  }

  if (!Array.isArray(monthly) || !payments || !monthlyCollections) {
    return (
      <ErrorState
        error={new Error('Financial analytics response was incomplete')}
        title="Failed to load financial analytics"
        message="Financial figures are unavailable. Retry before using this dashboard."
        retry={() => {
          void Promise.all([
            refetchMonthly(),
            refetchPayments(),
            refetchCollections(),
          ]);
        }}
      />
    );
  }

  const trend = monthly;
  const trendCurrencies = new Set(trend.map((row) => row.currency));
  if (trendCurrencies.size > 1) {
    return (
      <ErrorState
        error={new Error('Monthly collections mixed currencies')}
        title="Financial analytics currency mismatch"
        message="The collections series contains more than one currency and cannot be displayed as one chart."
        retry={() => void refetchMonthly()}
      />
    );
  }
  const trendCurrency = trendCurrencies.values().next().value as
    string | undefined;
  const collectionRate = payments.collection_rate;
  const totalRevenue = payments.total_collected;
  // The backend's total_pending is the complete outstanding set and already
  // includes overdue invoices; total_overdue is its informational subset.
  const outstanding = payments.total_pending;
  const collectedThisMonth = monthlyCollections.current_mrr;
  // Label what the BACKEND summed. /finance/analytics/* narrows each aggregate
  // to one denomination and returns which; `formatCurrency(x)` defaults its
  // second argument to KES, so every figure on this panel read "KSh" whatever
  // the school's actual currency. Fall back to the tenant formatter — never a
  // hard-coded unit — when the server names none.
  const money = (amount: unknown, code?: string | null) =>
    code ? formatMoneyByCode(amount, code) : formatTenantMoney(amount);
  const collectionDelta = monthlyCollections.growth_percentage;
  const chartData = trend.map((m) => ({
    month: monthLabel(m.month),
    currency: m.currency,
    // Recharts requires a binary number. Keep the authoritative API value as
    // an exact string until this presentation-only boundary.
    value: exactMoneyDisplayNumber(m.revenue),
  }));

  const statBox = {
    fontSize: { xs: '1.875rem', sm: '1.5rem' },
    fontWeight: 700,
  } as const;
  const subText = {
    fontSize: { xs: '0.875rem', sm: '0.75rem' },
    color: 'text.secondary',
    mt: { xs: 1, sm: 0.5 },
  } as const;
  const headerSx = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 0,
    pb: { md: 1 },
    p: { md: 3 },
  } as const;
  const titleSx = { fontSize: { md: '0.875rem' }, fontWeight: 500 } as const;
  const iconSx = {
    height: { md: 16 },
    width: { md: 16 },
    color: 'text.secondary',
  } as const;

  return (
    <PlanGate featureKey="advanced_analytics">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Overview Stats */}
        <Box
          sx={{
            display: 'grid',
            gap: 2.5,
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, 1fr)',
              md: 'repeat(4, 1fr)',
            },
          }}
        >
          <Card>
            <CardHeader sx={headerSx}>
              <CardTitle sx={titleSx}>Total Revenue</CardTitle>
              <AttachMoneyIcon sx={iconSx} />
            </CardHeader>
            <CardContent sx={{ p: { md: 3 } }}>
              <Box sx={statBox}>{money(totalRevenue, payments?.currency)}</Box>
              <Box component="p" sx={subText}>
                Collected to date
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={headerSx}>
              <CardTitle sx={titleSx}>Collection Rate</CardTitle>
              <TrendingUpIcon sx={iconSx} />
            </CardHeader>
            <CardContent sx={{ p: { md: 3 } }}>
              <Box sx={statBox}>{collectionRate.toFixed(1)}%</Box>
              <Box component="p" sx={subText}>
                of total invoiced
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={headerSx}>
              <CardTitle sx={titleSx}>Outstanding</CardTitle>
              <ErrorIcon sx={iconSx} />
            </CardHeader>
            <CardContent sx={{ p: { md: 3 } }}>
              <Box sx={statBox}>{money(outstanding, payments?.currency)}</Box>
              <Box component="p" sx={subText}>
                Pending and overdue
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={headerSx}>
              <CardTitle sx={titleSx}>Collected This Month</CardTitle>
              <CheckCircleIcon sx={iconSx} />
            </CardHeader>
            <CardContent sx={{ p: { md: 3 } }}>
              <Box sx={statBox}>
                {money(collectedThisMonth, monthlyCollections?.currency)}
              </Box>
              <Box component="p" sx={subText}>
                {collectionDelta === undefined
                  ? 'Settlement data unavailable'
                  : `${collectionDelta >= 0 ? '+' : ''}${collectionDelta.toFixed(1)}% from last month`}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Charts */}
        <Box
          sx={{
            display: 'grid',
            gap: { xs: 3, sm: 2.5 },
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
          }}
        >
          <TrendChart
            title="Collections by Settlement Month"
            data={chartData}
            valueFormatter={(value) => money(value, trendCurrency)}
          />
          <FeeCollectionCard />
        </Box>

        {/* Detailed Analytics */}
        <InvoiceSummaryCard />
      </Box>
    </PlanGate>
  );
}
