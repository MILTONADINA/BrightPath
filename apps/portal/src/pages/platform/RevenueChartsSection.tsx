import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";
import Box from "@mui/material/Box";
import { PLAN_CATALOG_CURRENCY } from "@/lib/platform-billing";
import { exactMoneyDisplayNumber } from "@/lib/exact-money";
import { formatCurrency } from "@/lib/utils";
import { formatMoneyWithCurrencyCode } from "@/lib/currency-code-display";

const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#8884D8"];

interface RevenuePlan {
  name: string;
  tier: string;
  count: number;
  revenue: string;
}

interface RevenueCountry {
  country: string;
  count: number;
  revenue: string;
  currency?: string;
  unconvertedCurrencies?: string[];
}

interface MonthlyRevenue {
  month: string;
  revenue: string;
  currency?: string;
  unconvertedCurrencies?: string[];
}

function missingFxCurrencies(
  rows?: Array<{ unconvertedCurrencies?: string[] }>,
): string[] {
  return [...new Set(rows?.flatMap((row) => row.unconvertedCurrencies ?? []) ?? [])]
    .sort();
}

function FxExclusionWarning({ currencies }: { currencies: string[] }) {
  if (currencies.length === 0) return null;
  return (
    <Box role="alert" sx={{ color: 'warning.dark', fontSize: '0.875rem', mb: 2 }}>
      Totals exclude {currencies.join(', ')} because matching FX rates are missing.
    </Box>
  );
}

export function RevenueTrendChart({ monthlyRevenue }: { monthlyRevenue?: MonthlyRevenue[] }) {
  const currency = monthlyRevenue?.find((row) => row.currency)?.currency ?? "KES";
  const missingFx = missingFxCurrencies(monthlyRevenue);
  const chartRows = monthlyRevenue?.map((row) => ({
    ...row,
    chartRevenue: exactMoneyDisplayNumber(row.revenue),
  }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly Revenue</CardTitle>
        <CardDescription>Revenue collected over the last 12 months</CardDescription>
      </CardHeader>
      <CardContent>
        <FxExclusionWarning currencies={missingFx} />
        <Box sx={{ height: '350px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartRows}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
              <Tooltip
                formatter={(_value, _name, item) => [formatCurrency(item.payload?.revenue, currency), "Revenue"]}
              />
              <Line
                type="monotone"
                dataKey="chartRevenue"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </CardContent>
    </Card>
  );
}

export function RevenueByPlanChart({ revenueByPlan }: { revenueByPlan?: RevenuePlan[] }) {
  const chartRows = revenueByPlan?.map((row) => ({
    ...row,
    chartRevenue: exactMoneyDisplayNumber(row.revenue),
  }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Revenue by Plan</CardTitle>
        <CardDescription>MRR distribution across subscription tiers</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', gap: 4 }}>
        <Box sx={{ height: '300px', flex: 1 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartRows}
                dataKey="chartRevenue"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={100}
                label={({ name, percent }) => `${name} (${((percent ?? 0) * 100).toFixed(0)}%)`}
              >
                {revenueByPlan?.map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(_value, _name, item) => [formatCurrency(item.payload?.revenue, PLAN_CATALOG_CURRENCY), "MRR"]} />
            </PieChart>
          </ResponsiveContainer>
        </Box>
        <Box sx={{ flex: 1 }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead>Tenants</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>MRR</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {revenueByPlan?.map((plan) => (
                <TableRow key={plan.tier}>
                  <TableCell sx={{ fontWeight: 500 }}>{plan.name}</TableCell>
                  <TableCell>{plan.count}</TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>{formatMoneyWithCurrencyCode(plan.revenue, PLAN_CATALOG_CURRENCY)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </CardContent>
    </Card>
  );
}

export function RevenueByCountryChart({ revenueByCountry }: { revenueByCountry?: RevenueCountry[] }) {
  const currency = revenueByCountry?.find((row) => row.currency)?.currency ?? "KES";
  const missingFx = missingFxCurrencies(revenueByCountry);
  const chartRows = revenueByCountry?.slice(0, 10).map((row) => ({
    ...row,
    chartRevenue: exactMoneyDisplayNumber(row.revenue),
  }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Revenue by Country</CardTitle>
        <CardDescription>Geographic distribution of revenue</CardDescription>
      </CardHeader>
      <FxExclusionWarning currencies={missingFx} />
      <CardContent sx={{ display: 'flex', gap: 4 }}>
        <Box sx={{ height: '300px', flex: 1 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartRows} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
              <YAxis type="category" dataKey="country" width={60} />
              <Tooltip formatter={(_value, _name, item) => [formatCurrency(item.payload?.revenue, currency), "MRR"]} />
              <Bar dataKey="chartRevenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Box>
        <Box sx={{ flex: 1 }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Country</TableHead>
                <TableHead>Tenants</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>MRR</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {revenueByCountry?.slice(0, 10).map((c) => (
                <TableRow key={c.country}>
                  <TableCell sx={{ fontWeight: 500 }}>{c.country}</TableCell>
                  <TableCell>{c.count}</TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>{formatMoneyWithCurrencyCode(c.revenue, c.currency ?? currency)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </CardContent>
    </Card>
  );
}
