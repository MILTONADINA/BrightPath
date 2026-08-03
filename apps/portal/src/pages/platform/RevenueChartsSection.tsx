import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";
import Box from "@mui/material/Box";
import { PLAN_CATALOG_CURRENCY } from "@/lib/platform-billing";

const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#8884D8"];

interface RevenuePlan {
  name: string;
  tier: string;
  count: number;
  revenue: number;
}

interface RevenueCountry {
  country: string;
  count: number;
  revenue: number;
  currency?: string;
  unconvertedCurrencies?: string[];
}

interface MonthlyRevenue {
  month: string;
  revenue: number;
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
            <LineChart data={monthlyRevenue}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
              <Tooltip
                formatter={(value: number) => [`${currency} ${value.toLocaleString()}`, "Revenue"]}
              />
              <Line
                type="monotone"
                dataKey="revenue"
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
                data={revenueByPlan}
                dataKey="revenue"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={100}
                label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
              >
                {revenueByPlan?.map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value: number) => [`${PLAN_CATALOG_CURRENCY} ${value.toLocaleString()}`, "MRR"]} />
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
                  <TableCell sx={{ textAlign: 'right' }}>{PLAN_CATALOG_CURRENCY} {(plan.revenue ?? 0).toLocaleString()}</TableCell>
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
            <BarChart data={revenueByCountry?.slice(0, 10)} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
              <YAxis type="category" dataKey="country" width={60} />
              <Tooltip formatter={(value: number) => [`${currency} ${value.toLocaleString()}`, "MRR"]} />
              <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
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
                  <TableCell sx={{ textAlign: 'right' }}>{c.currency ?? currency} {(c.revenue ?? 0).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </CardContent>
    </Card>
  );
}
