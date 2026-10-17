import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { useMemo } from "react";
import type { BillingInvoiceLike } from "./billing-invoice-fields";
import { Box } from "@mui/material";
import { formatFeeAggregate } from "@/lib/fee-currency";
import { resolveSubscriptionAggregateCurrency } from "@/lib/subscription-currency";
import {
  buildRevenueForecastModel,
  projectRevenueForecastPoints,
} from "./revenue-forecast-model";

type CurrencyBillingInvoice = BillingInvoiceLike & { id: string; currency?: string | null };

export function RevenueForecastCard({ invoices }: { invoices: CurrencyBillingInvoice[] }) {
  const aggregateCurrency = resolveSubscriptionAggregateCurrency(invoices);
  const formatSubscriptionMoney = (amount: unknown) =>
    formatFeeAggregate(amount, aggregateCurrency);
  const forecast = useMemo(() => {
    if (
      aggregateCurrency.kind === "mixed" ||
      aggregateCurrency.kind === "unavailable"
    ) {
      return { model: null, chartData: [], unavailable: true };
    }
    try {
      const model = buildRevenueForecastModel(invoices);
      return {
        model,
        chartData: projectRevenueForecastPoints(model.points),
        unavailable: false,
      };
    } catch {
      return { model: null, chartData: [], unavailable: true };
    }
  }, [aggregateCurrency.kind, invoices]);
  const forecastMetrics = forecast.model?.metrics;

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
              {formatSubscriptionMoney(forecastMetrics?.nextMonth)}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
              Next 3 Months
            </Box>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatSubscriptionMoney(forecastMetrics?.next3Months)}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <AttachMoneyIcon sx={{ height: 16, width: 16 }} />
              Next 6 Months
            </Box>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatSubscriptionMoney(forecastMetrics?.next6Months)}
            </Box>
          </Box>
        </Box>

        {forecast.unavailable && (
          <Box sx={{ color: 'error.main', fontSize: '0.875rem' }}>
            Forecast unavailable because an invoice amount or currency was invalid.
          </Box>
        )}

        <Box sx={{ height: '300px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={forecast.chartData}>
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
                dataKey="chartActual"
                stroke="hsl(var(--primary))" 
                strokeWidth={2}
                name="Actual Revenue"
                dot={{ r: 4 }}
              />
              <Line 
                type="monotone" 
                dataKey="chartForecast"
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
