import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { BillingInvoice } from "@/types/common";
import { Box } from "@mui/material";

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
          const issued = new Date(inv.issued_at || inv.created_at);
          const paid = new Date(inv.paid_at || inv.created_at);
          return sum + Math.floor((paid.getTime() - issued.getTime()) / (1000 * 60 * 60 * 24));
        }, 0) / paidInvoices.length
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
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>KES {currentMonthRevenue.toLocaleString()}</Box>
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
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>KES {totalCollected.toLocaleString()}</Box>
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
                KES {totalCollected.toLocaleString()} / KES {totalInvoiced.toLocaleString()}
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
