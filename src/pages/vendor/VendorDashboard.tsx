/**
 * Vendor Dashboard
 * Financial metrics for platform vendor role
 * Shows revenue, subscriptions, and growth - NO access to student/school data
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BarChartIcon from "@mui/icons-material/BarChart";
import BusinessIcon from "@mui/icons-material/Business";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import PeopleIcon from "@mui/icons-material/People";
import PieChartIcon from "@mui/icons-material/PieChart";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/utils";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  BarChart,
  Bar
} from "recharts";

interface SubscriptionMetrics {
  totalTenants: number;
  activeTenants: number;
  totalRevenue: number;
  monthlyRecurringRevenue: number;
  churnRate: number;
  growthRate: number;
  planBreakdown: { plan: string; count: number; revenue: number }[];
  revenueByMonth: { month: string; revenue: number }[];
}

// Use theme tokens instead of hardcoded colors
import { chartPalette } from "@/theme/muiTheme";

const PLAN_COLORS = {
  free: chartPalette.free,
  basic: chartPalette.basic,
  pro: chartPalette.pro,
  enterprise: chartPalette.enterprise
};

export default function VendorDashboard() {
  const { data: metrics, isLoading, error } = useQuery<SubscriptionMetrics>({
    queryKey: ["vendor-metrics"],
    queryFn: async () => {
      // Use the RPC for server-side aggregation
      const { data, error } = await supabase
        .rpc('get_vendor_metrics');

      if (error) throw error;

      // Type assertion as RPC returns JSON
      return data as unknown as SubscriptionMetrics;
    },
    staleTime: 60000, // 1 minute
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <PageHeader
          title="Vendor Dashboard"
          description="Platform financial overview"
        />
        <Card className="mt-6">
          <CardContent className="py-8 text-center text-muted-foreground">
            Failed to load metrics. Please try again.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Vendor Dashboard"
        description="Platform financial overview and subscription metrics"
      />

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Monthly Revenue</CardTitle>
            <AttachMoneyIcon className="h-5 w-5 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(metrics?.monthlyRecurringRevenue || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center">
              <TrendingUpIcon className="h-3 w-3 mr-1 text-green-500" />
              +{metrics?.growthRate}% from last month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Tenants</CardTitle>
            <BusinessIcon className="h-5 w-5 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.activeTenants || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              of {metrics?.totalTenants || 0} total tenants
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Churn Rate</CardTitle>
            <TrendingDownIcon className="h-5 w-5 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{(metrics?.churnRate || 0).toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              {metrics?.churnRate && metrics.churnRate < 5 ? "Healthy retention" : "Needs attention"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Avg Revenue/Tenant</CardTitle>
            <CreditCardIcon className="h-5 w-5 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(metrics?.activeTenants ? (metrics.monthlyRecurringRevenue / metrics.activeTenants) : 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">per month</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Revenue Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChartIcon className="h-4 w-4" />
              Revenue Trend
            </CardTitle>
            <CardDescription>Monthly recurring revenue over time</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={metrics?.revenueByMonth || []}>
                <XAxis dataKey="month" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  formatter={(value: number) => [`${formatCurrency(value)}`, 'Revenue']}
                  labelStyle={{ color: 'hsl(var(--foreground))' }}
                  contentStyle={{
                    backgroundColor: 'hsl(var(--background))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px'
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={{ fill: 'hsl(var(--primary))' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Plan Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <PieChartIcon className="h-4 w-4" />
              Subscription Plans
            </CardTitle>
            <CardDescription>Distribution by plan tier</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <RechartsPieChart>
                <Pie
                  data={metrics?.planBreakdown || []}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={80}
                  dataKey="count"
                  nameKey="plan"
                  label={({ plan, count }) => `${plan}: ${count}`}
                >
                {metrics?.planBreakdown?.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={PLAN_COLORS[entry.plan.toLowerCase() as keyof typeof PLAN_COLORS] || chartPalette.default}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </RechartsPieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Revenue by Plan */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Revenue by Plan</CardTitle>
          <CardDescription>Monthly revenue contribution per plan tier</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={metrics?.planBreakdown || []} layout="vertical">
              <XAxis type="number" tickFormatter={(v) => `$${v}`} />
              <YAxis dataKey="plan" type="category" width={80} />
              <Tooltip formatter={(value: number) => [formatCurrency(value), 'Revenue']} />
              <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Security Notice */}
      <Card className="border-blue-200 bg-blue-50/50">
        <CardContent className="py-4">
          <p className="text-sm text-blue-800 flex items-center gap-2">
            <PeopleIcon className="h-4 w-4" />
            <span>
              <strong>Data Privacy:</strong> As vendor, you only have access to aggregated financial metrics.
              Individual school, student, or grade data is not accessible from this dashboard.
            </span>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
