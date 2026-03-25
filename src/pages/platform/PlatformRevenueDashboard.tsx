/**
 * Platform Revenue Dashboard
 * Comprehensive financial analytics for platform owner
 * Shows MRR, ARR, revenue by plan/country, top tenants, trends
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import BusinessIcon from "@mui/icons-material/Business";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashboardLayout } from "@/components/DashboardLayout";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";
import {
  useMrrData,
  useMonthlyRevenue,
  useRevenueByPlan,
  useRevenueByCountry,
  useTopPayingTenants,
  useOutstandingInvoices,
} from "@/hooks/usePlatformRevenue";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#8884D8"];

export default function PlatformRevenueDashboard() {
  const { t } = useTranslation('pages');
  const [timeRange, setTimeRange] = useState<"6m" | "12m" | "all">("6m");

  // Use hooks instead of inline queries
  const { data: mrrData, isLoading: mrrDataLoading, error: mrrDataError } = useMrrData();
  const { data: monthlyRevenue, isLoading: monthlyRevenueLoading, error: monthlyRevenueError } = useMonthlyRevenue();
  const { data: revenueByPlan, isLoading: revenueByPlanLoading, error: revenueByPlanError } = useRevenueByPlan();
  const { data: revenueByCountry, isLoading: revenueByCountryLoading, error: revenueByCountryError } = useRevenueByCountry();
  const { data: topTenants, isLoading: topTenantsLoading, error: topTenantsError } = useTopPayingTenants();
  const { data: outstandingData, isLoading: outstandingDataLoading, error: outstandingDataError } = useOutstandingInvoices();

  const isLoading = mrrLoading || revenueLoading || planLoading || countryLoading || tenantsLoading || outstandingLoading;

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
      </DashboardLayout>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const previousMonthRevenue = monthlyRevenue?.[monthlyRevenue.length - 2]?.revenue || 0;
  const currentMonthRevenue = monthlyRevenue?.[monthlyRevenue.length - 1]?.revenue || 0;
  const revenueGrowth = previousMonthRevenue > 0 
    ? ((currentMonthRevenue - previousMonthRevenue) / previousMonthRevenue * 100).toFixed(1)
    : "0";

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Revenue Dashboard</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Financial analytics and revenue tracking
            </Box>
          </div>
          <Select value={timeRange} onValueChange={(v) => setTimeRange(v as typeof timeRange)}>
            <SelectTrigger sx={{ width: 128 }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="6m">Last 6 months</SelectItem>
              <SelectItem value="12m">Last 12 months</SelectItem>
              <SelectItem value="all">All time</SelectItem>
            </SelectContent>
          </Select>
        </Box>

        {/* Key Metrics */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>MRR</CardTitle>
              <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                KES {(mrrData?.mrr || 0).toLocaleString()}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Monthly Recurring Revenue
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>ARR</CardTitle>
              <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                KES {(mrrData?.arr || 0).toLocaleString()}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Annual Recurring Revenue
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Growth</CardTitle>
              {Number(revenueGrowth) >= 0 ? (
                <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              ) : (
                <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              )}
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${Number(revenueGrowth) >= 0 ? "text-green-600" : "text-red-600"}`}>
                {revenueGrowth}%
              </div>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Month-over-month
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outstanding</CardTitle>
              <ReceiptIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>
                KES {(outstandingData?.outstanding || 0).toLocaleString()}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {outstandingData?.overdueCount || 0} overdue, {outstandingData?.pendingCount || 0} pending
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Charts */}
        <Tabs defaultValue="trend" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TabsList>
            <TabsTrigger value="trend">Revenue Trend</TabsTrigger>
            <TabsTrigger value="plans">By Plan</TabsTrigger>
            <TabsTrigger value="countries">By Country</TabsTrigger>
          </TabsList>

          <TabsContent value="trend">
            <Card>
              <CardHeader>
                <CardTitle>Monthly Revenue</CardTitle>
                <CardDescription>Revenue collected over the last 12 months</CardDescription>
              </CardHeader>
              <CardContent>
                <Box sx={{ height: '350px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthlyRevenue}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
                      <Tooltip
                        formatter={(value: number) => [`KES ${value.toLocaleString()}`, "Revenue"]}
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
          </TabsContent>

          <TabsContent value="plans">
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
                      <Tooltip formatter={(value: number) => [`KES ${value.toLocaleString()}`, "MRR"]} />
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
                          <TableCell sx={{ textAlign: 'right' }}>KES {plan.revenue.toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="countries">
            <Card>
              <CardHeader>
                <CardTitle>Revenue by Country</CardTitle>
                <CardDescription>Geographic distribution of revenue</CardDescription>
              </CardHeader>
              <CardContent sx={{ display: 'flex', gap: 4 }}>
                <Box sx={{ height: '300px', flex: 1 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueByCountry?.slice(0, 10)} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
                      <YAxis type="category" dataKey="country" width={60} />
                      <Tooltip formatter={(value: number) => [`KES ${value.toLocaleString()}`, "MRR"]} />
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
                          <TableCell sx={{ textAlign: 'right' }}>KES {c.revenue.toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Top Tenants */}
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle>Top Paying Tenants</CardTitle>
                <CardDescription>Highest revenue generating institutions</CardDescription>
              </div>
              <BusinessIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
            </Box>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rank</TableHead>
                  <TableHead>Institution</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Monthly Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topTenants?.map((tenant, index) => (
                  <TableRow key={tenant.id}>
                    <TableCell>
                      <Badge variant={index < 3 ? "default" : "outline"}>#{index + 1}</Badge>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{tenant.name}</TableCell>
                    <TableCell>{tenant.country}</TableCell>
                    <TableCell sx={{ textTransform: 'capitalize' }}>{tenant.level}</TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>
                      KES {tenant.monthlyRevenue.toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
