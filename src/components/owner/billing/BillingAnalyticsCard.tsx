import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DescriptionIcon from "@mui/icons-material/Description";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { getChartColor } from "@/lib/chart-colors";
import { countByPredicates } from "@/lib/array-utils";
import { BillingInvoice } from "@/types/common";

export function BillingAnalyticsCard({ invoices }: { invoices: BillingInvoice[] }) {
  // Calculate metrics
  const totalRevenue = invoices.reduce((sum, inv) => sum + (inv.paid_amount || 0), 0);
  const totalOutstanding = invoices
    .filter((inv) => inv.status === "pending" || inv.status === "overdue")
    .reduce((sum, inv) => sum + (inv.total_amount - (inv.paid_amount || 0)), 0);
  const totalInvoices = invoices.length;
  
  // Efficient status counting
  const statusCounts = countByPredicates(invoices, {
    paid: inv => inv.status === "paid",
    pending: inv => inv.status === "pending",
    overdue: inv => inv.status === "overdue",
    cancelled: inv => inv.status === "cancelled"
  });

  // Status distribution
  const statusData = [
    { name: "Paid", value: statusCounts.paid, color: getChartColor('success') },
    { name: "Pending", value: statusCounts.pending, color: getChartColor('warning') },
    { name: "Overdue", value: statusCounts.overdue, color: getChartColor('error') },
    { name: "Cancelled", value: statusCounts.cancelled, color: getChartColor('neutral') },
  ].filter((item) => item.value > 0);

  // Monthly revenue trend (last 6 months)
  const monthlyData = invoices
    .filter((inv) => inv.status === "paid")
    .reduce((acc, inv) => {
      const month = new Date(inv.billing_period_start).toLocaleDateString("en-US", { month: "short", year: "numeric" });
      const existing = acc.find((item) => item.month === month);
      if (existing) {
        existing.revenue += inv.paid_amount || 0;
      } else {
        acc.push({ month, revenue: inv.paid_amount || 0 });
      }
      return acc;
    }, [] as { month: string; revenue: number }[])
    .slice(-6);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <AttachMoneyIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">KES {totalRevenue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <TrendingUpIcon className="inline h-3 w-3 text-green-600" /> From paid invoices
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Outstanding</CardTitle>
            <WarningIcon className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">KES {totalOutstanding.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground mt-1">Unpaid balance</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Invoices</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalInvoices}</div>
            <p className="text-xs text-muted-foreground mt-1">All time</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <TrendingDownIcon className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{statusCounts.overdue}</div>
            <p className="text-xs text-muted-foreground mt-1">Requires attention</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 md:grid-cols-2">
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
                <Tooltip formatter={(value) => `KES ${Number(value).toLocaleString()}`} />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" />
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
      </div>
    </div>
  );
}
