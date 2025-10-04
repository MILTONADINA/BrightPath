import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { TrendingUp, DollarSign, Target, Clock } from "lucide-react";
import { BillingInvoice } from "@/types/common";

export function RevenueReportCard({ invoices }: { invoices: BillingInvoice[] }) {
  // Monthly Revenue Trend (last 12 months)
  const monthlyRevenue = invoices
    .filter((inv) => inv.status === "paid")
    .reduce((acc, inv) => {
      const month = new Date(inv.paid_at || inv.billing_period_start).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      });
      const existing = acc.find((item) => item.month === month);
      if (existing) {
        existing.revenue += inv.paid_amount || 0;
        existing.invoices += 1;
      } else {
        acc.push({ month, revenue: inv.paid_amount || 0, invoices: 1 });
      }
      return acc;
    }, [] as { month: string; revenue: number; invoices: number }[])
    .slice(-12);

  // MRR (Monthly Recurring Revenue)
  const currentMonthRevenue = monthlyRevenue[monthlyRevenue.length - 1]?.revenue || 0;
  const previousMonthRevenue = monthlyRevenue[monthlyRevenue.length - 2]?.revenue || 0;
  const mrrGrowth =
    previousMonthRevenue > 0
      ? ((currentMonthRevenue - previousMonthRevenue) / previousMonthRevenue) * 100
      : 0;

  // Collection metrics
  const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.total_amount, 0);
  const totalCollected = invoices.reduce((sum, inv) => sum + (inv.paid_amount || 0), 0);
  const collectionRate = totalInvoiced > 0 ? (totalCollected / totalInvoiced) * 100 : 0;

  // Average collection time (days)
  const paidInvoices = invoices.filter((inv) => inv.paid_at);
  const avgCollectionTime =
    paidInvoices.length > 0
      ? paidInvoices.reduce((sum, inv) => {
          const issued = new Date(inv.issued_at);
          const paid = new Date(inv.paid_at);
          return sum + Math.floor((paid.getTime() - issued.getTime()) / (1000 * 60 * 60 * 24));
        }, 0) / paidInvoices.length
      : 0;

  // Revenue by cadence
  const revenueByPlan = invoices
    .filter((inv) => inv.status === "paid")
    .reduce((acc, inv) => {
      const planName = "Subscription"; // Could enhance to show actual plan names
      const existing = acc.find((item) => item.name === planName);
      if (existing) {
        existing.value += inv.paid_amount || 0;
      } else {
        acc.push({ name: planName, value: inv.paid_amount || 0 });
      }
      return acc;
    }, [] as { name: string; value: number }[]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Revenue Analytics</CardTitle>
        <CardDescription>Detailed revenue metrics and trends</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Key Metrics */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">MRR</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">KES {currentMonthRevenue.toLocaleString()}</div>
              <p className={`text-xs ${mrrGrowth >= 0 ? "text-green-600" : "text-red-600"}`}>
                <TrendingUp className="inline h-3 w-3" />{" "}
                {mrrGrowth >= 0 ? "+" : ""}
                {mrrGrowth.toFixed(1)}% from last month
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">KES {totalCollected.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">All time collected</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Collection Rate</CardTitle>
              <Target className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{collectionRate.toFixed(1)}%</div>
              <p className="text-xs text-muted-foreground">
                KES {totalCollected.toLocaleString()} / KES {totalInvoiced.toLocaleString()}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Collection Time</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{avgCollectionTime.toFixed(0)} days</div>
              <p className="text-xs text-muted-foreground">From invoice to payment</p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <Tabs defaultValue="trend" className="w-full">
          <TabsList>
            <TabsTrigger value="trend">Revenue Trend</TabsTrigger>
            <TabsTrigger value="volume">Invoice Volume</TabsTrigger>
          </TabsList>

          <TabsContent value="trend" className="space-y-4">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip formatter={(value) => `KES ${Number(value).toLocaleString()}`} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  name="Revenue"
                />
              </LineChart>
            </ResponsiveContainer>
          </TabsContent>

          <TabsContent value="volume" className="space-y-4">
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
