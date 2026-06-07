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
import { formatCurrency } from "@/lib/utils";
import { useVendorMetrics } from "@/hooks/useVendor";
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

// Use theme tokens instead of hardcoded colors
import { chartPalette } from "@/theme/muiTheme";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";

const PLAN_COLORS = {
  free: chartPalette.free,
  basic: chartPalette.basic,
  pro: chartPalette.pro,
  enterprise: chartPalette.enterprise
};

export default function VendorDashboard() {
  const { data: metrics, isLoading, error } = useVendorMetrics();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <PageHeader
          title="Vendor Dashboard"
          description="Platform financial overview"
        />
        <Card sx={{ mt: 3 }}>
          <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
            Failed to load metrics. Please try again.
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
      <PageHeader
        title="Vendor Dashboard"
        description="Platform financial overview and subscription metrics"
      />

      {/* Key Metrics */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Monthly Revenue</CardTitle>
            <AttachMoneyIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatCurrency(metrics?.monthlyRecurringRevenue || 0)}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5, display: 'flex', alignItems: 'center' }}>
              <TrendingUpIcon sx={{ height: 12, width: 12, mr: 0.5, color: 'success.main' }} />
              +{metrics?.growthRate}% from last month
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Active Tenants</CardTitle>
            <BusinessIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{metrics?.activeTenants || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              of {metrics?.totalTenants || 0} total tenants
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Churn Rate</CardTitle>
            <TrendingDownIcon sx={{ height: 20, width: 20, color: 'warning.dark' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{(metrics?.churnRate || 0).toFixed(1)}%</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {metrics?.churnRate && metrics.churnRate < 5 ? "Healthy retention" : "Needs attention"}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Avg Revenue/Tenant</CardTitle>
            <CreditCardIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatCurrency(metrics?.activeTenants ? (metrics.monthlyRecurringRevenue / metrics.activeTenants) : 0)}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>per month</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Charts */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {/* Revenue Trend */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 1 }}>
              <BarChartIcon sx={{ height: 16, width: 16 }} />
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
                  formatter={(value: number | undefined) => [`${formatCurrency(value || 0)}`, 'Revenue']}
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
            <CardTitle sx={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 1 }}>
              <PieChartIcon sx={{ height: 16, width: 16 }} />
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
                  label={({ plan, count }: { plan: string; count: number }) => `${plan}: ${count}`}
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
      </Box>

      {/* Revenue by Plan */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: '1rem' }}>Revenue by Plan</CardTitle>
          <CardDescription>Monthly revenue contribution per plan tier</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={metrics?.planBreakdown || []} layout="vertical">
              <XAxis type="number" tickFormatter={(v) => `$${v}`} />
              <YAxis dataKey="plan" type="category" width={80} />
              <Tooltip formatter={(value: number | undefined) => [formatCurrency(value || 0), 'Revenue']} />
              <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Security Notice */}
      <Card sx={{ borderColor: 'info.light', bgcolor: (t) => alpha(t.palette.info.main, 0.06) }}>
        <CardContent sx={{ py: 2 }}>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'primary.main', display: 'flex', alignItems: 'center', gap: 1 }}>
            <PeopleIcon sx={{ height: 16, width: 16 }} />
            <span>
              <strong>Data Privacy:</strong> As vendor, you only have access to aggregated financial metrics.
              Individual school, student, or grade data is not accessible from this dashboard.
            </span>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
