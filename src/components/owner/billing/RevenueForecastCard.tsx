import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, Calendar, DollarSign } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { useMemo } from "react";
import { BillingInvoice } from "@/types/common";

export function RevenueForecastCard({ invoices }: { invoices: BillingInvoice[] }) {
  const forecastData = useMemo(() => {
    const now = new Date();
    const months = [];

    // Historical data (last 6 months)
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      const monthInvoices = invoices.filter((inv: BillingInvoice) => {
        const invDate = new Date(inv.created_at);
        return invDate.getFullYear() === date.getFullYear() && 
               invDate.getMonth() === date.getMonth();
      });

      const actualRevenue = monthInvoices.reduce((sum: number, inv: BillingInvoice) => 
        sum + (inv.paid_amount || 0), 0
      );

      months.push({
        month: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        actual: actualRevenue,
        forecast: null,
      });
    }

    // Calculate average growth rate
    const recentMonths = months.slice(-3).map(m => m.actual);
    const avgRevenue = recentMonths.reduce((a, b) => a + b, 0) / recentMonths.length;
    const growthRate = recentMonths.length > 1 
      ? (recentMonths[recentMonths.length - 1] - recentMonths[0]) / recentMonths[0] 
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
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Revenue Forecast</CardTitle>
            <CardDescription>Projected revenue based on historical trends</CardDescription>
          </div>
          <TrendingUp className="h-5 w-5 text-muted-foreground" />
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              Next Month
            </div>
            <div className="text-2xl font-bold">
              KES {forecastMetrics.nextMonth.toLocaleString()}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              Next 3 Months
            </div>
            <div className="text-2xl font-bold">
              KES {forecastMetrics.next3Months.toLocaleString()}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <DollarSign className="h-4 w-4" />
              Next 6 Months
            </div>
            <div className="text-2xl font-bold">
              KES {forecastMetrics.next6Months.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="h-[300px]">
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
                formatter={(value: number) => [`KES ${value.toLocaleString()}`, '']}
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
        </div>

        <div className="text-xs text-muted-foreground">
          * Forecast based on historical growth trends and current subscription base
        </div>
      </CardContent>
    </Card>
  );
}
