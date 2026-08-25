import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { useMemo } from "react";
import { type BillingInvoiceLike, invoicePaid, paidTimestamp } from "./billing-invoice-fields";
import { Box } from "@mui/material";
import { formatFeeAggregate } from "@/lib/fee-currency";
import { resolveSubscriptionAggregateCurrency } from "@/lib/subscription-currency";
import { exactMoneyDisplayNumber, sumExactMoney } from "@/lib/exact-money";

type CurrencyBillingInvoice = BillingInvoiceLike & { id: string; currency?: string | null };

export function RevenueForecastCard({ invoices }: { invoices: CurrencyBillingInvoice[] }) {
  const aggregateCurrency = resolveSubscriptionAggregateCurrency(invoices);
  const formatSubscriptionMoney = (amount: unknown) =>
    formatFeeAggregate(amount, aggregateCurrency);
  const forecastData = useMemo(() => {
    const now = new Date();
    const months = [];

    // Historical data (last 6 months)
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      
      // R69: bucket collected revenue by the paid/period timestamp (the
      // subscription DTO has no created_at → new Date(undefined) never matched
      // any month) and read the amount via invoicePaid (paid_amount is absent).
      const monthInvoices = invoices.filter((inv) => {
        const ts = paidTimestamp(inv);
        const invDate = ts ? new Date(ts) : null;
        return (
          !!invDate &&
          !isNaN(invDate.getTime()) &&
          invDate.getFullYear() === date.getFullYear() &&
          invDate.getMonth() === date.getMonth()
        );
      });

      const exactActualRevenue = sumExactMoney(
        monthInvoices.map(invoicePaid),
        "monthly collected revenue",
      );
      const actualRevenue = exactMoneyDisplayNumber(exactActualRevenue) ?? 0;

      months.push({
        month: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        actual: actualRevenue,
        forecast: null,
      });
    }

    // Calculate average growth rate.
    // Guard against a zero (or absent) baseline month — common for new/low-volume
    // tenants — which would otherwise yield Infinity/NaN and render "KES Infinity".
    const recentMonths = months.slice(-3).map(m => m.actual);
    const base = recentMonths[0];
    const growthRate = recentMonths.length > 1 && base > 0
      ? Math.min(Math.max((recentMonths[recentMonths.length - 1] - base) / base, -0.5), 0.5)
      : 0.05; // Default 5% growth

    // Forecast next 6 months
    let lastActual = months[months.length - 1].actual;
    for (let i = 1; i <= 6; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const forecastValue = lastActual * (1 + growthRate);
      
      months.push({
        month: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        actual: null,
        forecast: Math.round(forecastValue),
      });
      
      lastActual = forecastValue;
    }

    return months;
  }, [invoices]);

  const forecastMetrics = useMemo(() => {
    const nextMonthForecast = forecastData.find(d => d.forecast && !d.actual)?.forecast || 0;
    const next3MonthsForecast = forecastData
      .filter(d => d.forecast && !d.actual)
      .slice(0, 3)
      .reduce((sum, d) => sum + (d.forecast || 0), 0);
    const next6MonthsForecast = forecastData
      .filter(d => d.forecast && !d.actual)
      .reduce((sum, d) => sum + (d.forecast || 0), 0);

    return {
      nextMonth: nextMonthForecast,
      next3Months: next3MonthsForecast,
      next6Months: next6MonthsForecast,
    };
  }, [forecastData]);

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Revenue Forecast</CardTitle>
            <CardDescription>Projected revenue based on historical trends</CardDescription>
          </div>
          <TrendingUpIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
        </Box>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
              Next Month
            </Box>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatSubscriptionMoney(forecastMetrics.nextMonth)}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
              Next 3 Months
            </Box>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatSubscriptionMoney(forecastMetrics.next3Months)}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <AttachMoneyIcon sx={{ height: 16, width: 16 }} />
              Next 6 Months
            </Box>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatSubscriptionMoney(forecastMetrics.next6Months)}
            </Box>
          </Box>
        </Box>

        <Box sx={{ height: '300px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={forecastData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="month" 
                tick={{ fontSize: 12 }}
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis 
                tick={{ fontSize: 12 }}
                tickFormatter={(value) => `${(value / 1000).toFixed(0)}K`}
              />
              <Tooltip 
                formatter={(value: number) => [formatSubscriptionMoney(value), '']}
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="actual" 
                stroke="hsl(var(--primary))" 
                strokeWidth={2}
                name="Actual Revenue"
                dot={{ r: 4 }}
              />
              <Line 
                type="monotone" 
                dataKey="forecast" 
                stroke="hsl(var(--primary))" 
                strokeWidth={2}
                strokeDasharray="5 5"
                name="Forecasted Revenue"
                dot={{ r: 4, strokeDasharray: 'none' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </Box>

        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          * Forecast based on historical growth trends and current subscription base
        </Box>
      </CardContent>
    </Card>
  );
}
