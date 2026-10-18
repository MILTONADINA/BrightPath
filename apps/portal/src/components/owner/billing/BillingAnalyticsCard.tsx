import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DescriptionIcon from "@mui/icons-material/Description";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { getChartColor } from "@/lib/chart-colors";
import { countByPredicates } from "@/lib/array-utils";
import {
  type BillingInvoiceLike,
  invoicePaid,
  invoiceOutstanding,
  paidTimestamp,
  monthLabel,
} from "./billing-invoice-fields";
import { Box } from "@mui/material";
import { formatFeeAggregate } from "@/lib/fee-currency";
import { resolveSubscriptionAggregateCurrency } from "@/lib/subscription-currency";
import { exactMoneyDisplayNumber, sumExactMoney } from "@/lib/exact-money";

type CurrencyBillingInvoice = BillingInvoiceLike & { id: string; currency?: string | null };

export function BillingAnalyticsCard({ invoices }: { invoices: CurrencyBillingInvoice[] }) {
  const aggregateCurrency = resolveSubscriptionAggregateCurrency(invoices);
  const formatSubscriptionMoney = (amount: unknown) =>
    formatFeeAggregate(amount, aggregateCurrency);
  // R69: read via the shared subscription-invoice helpers — the DTO has no
  // paid_amount/total_amount/billing_period_start, so the old reads rendered
  // Total Revenue KES 0 and Outstanding KES NaN.
  const totalRevenue = sumExactMoney(invoices.map(invoicePaid), "invoice paid amount");
  const totalOutstanding = sumExactMoney(
    invoices
      .filter((inv) => inv.status === "pending" || inv.status === "overdue")
      .map(invoiceOutstanding),
    "invoice outstanding amount",
  );
  const totalInvoices = invoices.length;

  const statusCounts = countByPredicates(invoices, {
    paid: inv => inv.status === "paid",
    pending: inv => inv.status === "pending",
    overdue: inv => inv.status === "overdue",
    cancelled: inv => inv.status === "cancelled"
  });

  const statusData = [
    { name: "Paid", value: statusCounts.paid, color: getChartColor('success') },
    { name: "Pending", value: statusCounts.pending, color: getChartColor('warning') },
    { name: "Overdue", value: statusCounts.overdue, color: getChartColor('error') },
    { name: "Cancelled", value: statusCounts.cancelled, color: getChartColor('neutral') },
  ].filter((item) => item.value > 0);

  const monthlyData = invoices
    .filter((inv) => inv.status === "paid")
    .reduce((acc, inv) => {
      const month = monthLabel(paidTimestamp(inv));
      const amt = invoicePaid(inv);
      const existing = acc.find((item) => item.month === month);
      if (existing) {
        existing.revenue = sumExactMoney(
          [existing.revenue, amt],
          "monthly collected revenue",
        );
      } else {
        acc.push({ month, revenue: amt });
      }
      return acc;
    }, [] as { month: string; revenue: string }[])
    .slice(-6)
    .map((item) => ({
      ...item,
      chartRevenue: exactMoneyDisplayNumber(item.revenue) ?? 0,
    }));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Summary Cards */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Revenue</CardTitle>
            <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatSubscriptionMoney(totalRevenue)}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              <TrendingUpIcon sx={{ display: 'inline', height: 12, width: 12, color: 'success.main' }} /> From paid invoices
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outstanding</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatSubscriptionMoney(totalOutstanding)}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Unpaid balance</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Invoices</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalInvoices}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>All time</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
            <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{statusCounts.overdue}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Requires attention</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Charts */}
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
        <Card>
          <CardHeader>
            <CardTitle>Revenue Trend</CardTitle>
            <CardDescription>Monthly revenue from paid invoices</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip formatter={(_value, _name, item) => formatSubscriptionMoney(item.payload.revenue)} />
                <Bar dataKey="chartRevenue" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice Status</CardTitle>
            <CardDescription>Distribution of invoice statuses</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
