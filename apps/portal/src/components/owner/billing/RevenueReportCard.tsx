import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { BillingInvoice } from "@/types/common";
import { Box } from "@mui/material";
import { formatFeeAggregate } from "@/lib/fee-currency";
import { resolveSubscriptionAggregateCurrency } from "@/lib/subscription-currency";
import {
  exactMoneyDisplayNumber,
  exactMoneyRatioPercent,
  subtractExactMoney,
  sumExactMoney,
} from "@/lib/exact-money";
import {
  invoiceAmount,
  invoicePaid,
  paidTimestamp,
} from "./billing-invoice-fields";

// The /finance/subscription-invoices endpoint returns SubscriptionInvoice rows
// ({ id, tenant_id, amount, status, due_date, paid_date }) — it does NOT return the
// richer BillingInvoice fields (total_amount, paid_amount, paid_at, billing_period_*).
// Every metric below reads `amount`/`paid_date` first (with total_amount/paid_at as a
// fallback for callers that DO pass full BillingInvoices) and guards every accumulation
// with `|| 0` so nothing can render NaN.
type RevenueInvoice = Partial<BillingInvoice> & {
  status: string;
  amount?: string;
  currency?: string | null;
  paid_date?: string | null;
};

export function RevenueReportCard({ invoices }: { invoices: RevenueInvoice[] }) {
  const aggregateCurrency = resolveSubscriptionAggregateCurrency(invoices);
  const formatSubscriptionMoney = (amount: unknown) =>
    formatFeeAggregate(amount, aggregateCurrency);
  // Monthly Revenue Trend (last 12 months) — collected revenue = amount of paid invoices
  const monthlyRevenue = invoices
    .filter((inv) => inv.status === "paid")
    .reduce((acc, inv) => {
      const ts = paidTimestamp(inv);
      const parsed = ts ? new Date(ts) : null;
      const key = parsed && !isNaN(parsed.getTime())
        ? `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, "0")}`
        : "unknown";
      const month = parsed && !isNaN(parsed.getTime())
        ? parsed.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })
        : "Unknown";
      const amt = invoiceAmount(inv);
      const existing = acc.find((item) => item.key === key);
      if (existing) {
        existing.revenue = sumExactMoney(
          [existing.revenue, amt],
          "monthly subscription revenue",
        );
        existing.invoices += 1;
      } else {
        acc.push({ key, month, revenue: amt, invoices: 1 });
      }
      return acc;
    }, [] as { key: string; month: string; revenue: string; invoices: number }[])
    .sort((a, b) => {
      if (a.key === "unknown") return -1;
      if (b.key === "unknown") return 1;
      return a.key.localeCompare(b.key);
    })
    .slice(-12)
    .map((item) => ({
      ...item,
      revenueChart: exactMoneyDisplayNumber(item.revenue) ?? 0,
    }));

  // MRR (Monthly Recurring Revenue)
  const currentMonthRevenue = monthlyRevenue[monthlyRevenue.length - 1]?.revenue ?? "0.00";
  const previousMonthRevenue = monthlyRevenue[monthlyRevenue.length - 2]?.revenue ?? "0.00";
  const mrrDelta = subtractExactMoney(currentMonthRevenue, previousMonthRevenue);
  const mrrGrowth = mrrDelta === null
    ? 0
    : exactMoneyRatioPercent(mrrDelta, previousMonthRevenue) ?? 0;

  // Collection metrics — invoiced = sum of every invoice's amount; collected = amount of
  // paid invoices (fall back to paid_amount when a full BillingInvoice is supplied).
  const totalInvoiced = sumExactMoney(
    invoices.map(invoiceAmount),
    "total invoiced amount",
  );
  const totalCollected = sumExactMoney(
    invoices.map(invoicePaid),
    "total collected amount",
  );
  const collectionRate = exactMoneyRatioPercent(totalCollected, totalInvoiced) ?? 0;

  // Average collection time (days) — only computable for invoices that expose both an
  // issued date and a paid date; guarded so a missing/invalid date never yields NaN.
  const collectionTimes = invoices
    .filter((inv) => inv.status === "paid")
    .map((inv) => {
      const issuedTs = inv.issued_at || inv.billing_period_start || inv.created_at;
      const paidTs = inv.paid_date || inv.paid_at;
      if (!issuedTs || !paidTs) return null;
      const issued = new Date(issuedTs);
      const paid = new Date(paidTs);
      if (isNaN(issued.getTime()) || isNaN(paid.getTime())) return null;
      return Math.floor((paid.getTime() - issued.getTime()) / (1000 * 60 * 60 * 24));
    })
    .filter((d): d is number => d !== null);
  const avgCollectionTime =
    collectionTimes.length > 0
      ? collectionTimes.reduce((sum, d) => sum + d, 0) / collectionTimes.length
      : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Revenue Analytics</CardTitle>
        <CardDescription>Detailed revenue metrics and trends</CardDescription>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Key Metrics */}
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>MRR</CardTitle>
              <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatSubscriptionMoney(currentMonthRevenue)}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: mrrGrowth >= 0 ? 'success.main' : 'error.main' }}>
                <TrendingUpIcon sx={{ display: 'inline', height: 12, width: 12 }} />{" "}
                {mrrGrowth >= 0 ? "+" : ""}
                {mrrGrowth.toFixed(1)}% from last month
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Revenue</CardTitle>
              <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatSubscriptionMoney(totalCollected)}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>All time collected</Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Collection Rate</CardTitle>
              <GpsFixedIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{collectionRate.toFixed(1)}%</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {formatSubscriptionMoney(totalCollected)} / {formatSubscriptionMoney(totalInvoiced)}
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Collection Time</CardTitle>
              <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{avgCollectionTime.toFixed(0)} days</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>From invoice to payment</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Charts */}
        <Tabs defaultValue="trend" sx={{ width: '100%' }}>
          <TabsList>
            <TabsTrigger value="trend">Revenue Trend</TabsTrigger>
            <TabsTrigger value="volume">Invoice Volume</TabsTrigger>
          </TabsList>

          <TabsContent value="trend" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip formatter={(_value, _name, item) => formatSubscriptionMoney(item.payload.revenue)} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="revenueChart"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  name="Revenue"
                />
              </LineChart>
            </ResponsiveContainer>
          </TabsContent>

          <TabsContent value="volume" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="invoices" fill="hsl(var(--primary))" name="Invoices Issued" />
              </BarChart>
            </ResponsiveContainer>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
