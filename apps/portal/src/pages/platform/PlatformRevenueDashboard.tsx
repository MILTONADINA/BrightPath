/**
 * Platform Revenue Dashboard
 * Comprehensive financial analytics for platform owner
 * Shows MRR, ARR, revenue by plan/country, top tenants, trends
 */

import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import BusinessIcon from "@mui/icons-material/Business";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardLayout } from "@/components/DashboardLayout";
import { RevenueTrendChart, RevenueByPlanChart, RevenueByCountryChart } from "./RevenueChartsSection";
import {
  useMrrData,
  useMonthlyRevenue,
  useRevenueByPlan,
  useRevenueByCountry,
  useTopPayingTenants,
  useOutstandingInvoices,
} from "@/hooks/usePlatformRevenue";
import { PLAN_CATALOG_CURRENCY } from "@/lib/platform-billing";
import {
  exactMoneyRatioPercent,
  subtractExactMoney,
  sumExactMoney,
} from "@/lib/exact-money";
import {
  formatMoneyWithCurrencyCode,
  formatMoneyWithCurrencySymbol,
} from "@/lib/currency-code-display";

import Box from "@mui/material/Box";

export default function PlatformRevenueDashboard() {
  // Use hooks instead of inline queries
  const { data: mrrData, error: mrrError, isLoading: mrrLoading, refetch: refetchMrr } = useMrrData();
  const { data: monthlyRevenue, error: revenueError, isLoading: revenueLoading, refetch: refetchRevenue } = useMonthlyRevenue();
  const { data: revenueByPlan, error: planError, isLoading: planLoading, refetch: refetchPlan } = useRevenueByPlan();
  const { data: revenueByCountry, error: countryError, isLoading: countryLoading, refetch: refetchCountry } = useRevenueByCountry();
  const { data: topTenants, error: tenantsError, isLoading: tenantsLoading, refetch: refetchTenants } = useTopPayingTenants();
  const { data: outstandingData, error: outstandingError, isLoading: outstandingLoading, refetch: refetchOutstanding } = useOutstandingInvoices();

  const isLoading = mrrLoading || revenueLoading || planLoading || countryLoading || tenantsLoading || outstandingLoading;

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
  }


  const queryError = mrrError ?? revenueError ?? planError ?? countryError ?? tenantsError ?? outstandingError;
  const retryAll = () => {
    void Promise.all([
      refetchMrr(),
      refetchRevenue(),
      refetchPlan(),
      refetchCountry(),
      refetchTenants(),
      refetchOutstanding(),
    ]);
  };

  // These datasets describe one financial dashboard. Any missing query makes
  // zero-valued cards and empty charts indistinguishable from real zeroes.
  if (queryError) {
    return (
      <ErrorState
        error={queryError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={retryAll}
      />
    );
  }
  const previousMonth = monthlyRevenue?.[monthlyRevenue.length - 2];
  const currentMonth = monthlyRevenue?.[monthlyRevenue.length - 1];
  const previousMonthRevenue = previousMonth?.revenue ?? "0.00";
  const currentMonthRevenue = currentMonth?.revenue ?? "0.00";
  const growthMissingFx = [...new Set([
    ...(previousMonth?.unconvertedCurrencies ?? []),
    ...(currentMonth?.unconvertedCurrencies ?? []),
  ])].sort();
  const revenueDelta = subtractExactMoney(currentMonthRevenue, previousMonthRevenue);
  const revenueGrowth = growthMissingFx.length > 0
    ? null
    : exactMoneyRatioPercent(revenueDelta, previousMonthRevenue) ?? 0;

  // The API returns per-tenant rollups. Only aggregate values that explicitly
  // share a denomination; adding different currencies would invent a total.
  const outstandingTotals = Array.from(
    (outstandingData ?? []).reduce((totals, row) => {
      const currency = row.currency?.trim().toUpperCase() || "UNSPECIFIED";
      totals.set(
        currency,
        sumExactMoney(
          [totals.get(currency) ?? "0.00", row.amount || "0.00"],
          `${currency} outstanding invoice total`,
        ),
      );
      return totals;
    }, new Map<string, string>()),
    ([currency, amount]) => ({ currency, amount }),
  ).sort((left, right) => left.currency.localeCompare(right.currency));
  const outstandingMissingFx = [...new Set(
    (outstandingData ?? []).flatMap((row) => row.unconvertedCurrencies ?? []),
  )].sort();
  const overdueCount = outstandingData?.filter((r) => r.days_overdue > 0).length || 0;
  const pendingCount = outstandingData?.filter((r) => r.days_overdue <= 0).length || 0;

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Revenue Dashboard</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Financial analytics and revenue tracking
            </Box>
          </div>
        </Box>

        {/* Key Metrics */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>MRR</CardTitle>
              <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {formatMoneyWithCurrencyCode(mrrData?.current_mrr ?? "0.00", PLAN_CATALOG_CURRENCY)}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Monthly Recurring Revenue
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>ARR</CardTitle>
              <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {formatMoneyWithCurrencyCode(mrrData?.projected_arr ?? "0.00", PLAN_CATALOG_CURRENCY)}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Annual Recurring Revenue
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Growth</CardTitle>
              {revenueGrowth === null || revenueGrowth >= 0 ? (
                <TrendingUpIcon sx={{ height: 16, width: 16, color: revenueGrowth === null ? 'text.secondary' : 'success.main' }} />
              ) : (
                <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              )}
            </CardHeader>
            <CardContent>
              <Box
                sx={{
                  fontSize: '1.5rem',
                  fontWeight: 700,
                  color:
                    revenueGrowth === null
                      ? 'text.secondary'
                      : revenueGrowth >= 0
                        ? 'success.main'
                        : 'error.main',
                }}
              >
                {revenueGrowth === null ? "Unavailable" : `${revenueGrowth.toFixed(1)}%`}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {growthMissingFx.length > 0
                  ? `Missing FX rates: ${growthMissingFx.join(', ')}`
                  : "Month-over-month"}
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outstanding</CardTitle>
              <ReceiptIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              {outstandingTotals.length === 0 ? (
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  No outstanding subscription receivables.
                </Box>
              ) : outstandingTotals.map(({ currency, amount }) => (
                <Box key={currency} sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>
                  {formatMoneyWithCurrencySymbol(amount, currency)}
                </Box>
              ))}
              {outstandingMissingFx.length > 0 && (
                <Box role="alert" sx={{ mt: 0.5, fontSize: '0.75rem', color: 'warning.dark' }}>
                  Excludes currencies without FX rates: {outstandingMissingFx.join(', ')}
                </Box>
              )}
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {overdueCount} overdue, {pendingCount} pending
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Charts */}
        <Tabs defaultValue="trend" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TabsList>
            <TabsTrigger value="trend">Revenue Trend</TabsTrigger>
            <TabsTrigger value="plans">By Plan</TabsTrigger>
            <TabsTrigger value="countries">By Country</TabsTrigger>
          </TabsList>

          <TabsContent value="trend">
            <RevenueTrendChart monthlyRevenue={monthlyRevenue} />
          </TabsContent>

          <TabsContent value="plans">
            <RevenueByPlanChart revenueByPlan={revenueByPlan} />
          </TabsContent>

          <TabsContent value="countries">
            <RevenueByCountryChart revenueByCountry={revenueByCountry} />
          </TabsContent>
        </Tabs>

        {/* Top Tenants */}
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle>Top Paying Tenants</CardTitle>
                <CardDescription>Highest revenue generating institutions</CardDescription>
              </div>
              <BusinessIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
            </Box>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rank</TableHead>
                  <TableHead>Institution</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Monthly Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topTenants?.map((tenant, index) => (
                  <TableRow key={tenant.id}>
                    <TableCell>
                      <Badge variant={index < 3 ? "default" : "outline"}>#{index + 1}</Badge>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{tenant.name}</TableCell>
                    <TableCell>{tenant.country}</TableCell>
                    <TableCell sx={{ textTransform: 'capitalize' }}>{tenant.level}</TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>
                      {/* Was hardcoded "KES": the ranking is now computed on
                          CONVERTED revenue and the row says which currency that
                          is, plus any currency with no rate that is excluded. */}
                      {formatMoneyWithCurrencyCode(tenant.monthlyRevenue, tenant.currency ?? "KES")}
                      {tenant.unconvertedCurrencies && tenant.unconvertedCurrencies.length > 0 && (
                        <Box component="span" sx={{ display: 'block', fontSize: '0.75rem', color: 'warning.main', fontWeight: 400 }}>
                          + {tenant.unconvertedCurrencies.join(', ')} not converted (no rate)
                        </Box>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
