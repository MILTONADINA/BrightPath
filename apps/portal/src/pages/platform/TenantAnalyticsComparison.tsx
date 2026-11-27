/**
 * Tenant Analytics Comparison
 * Platform Admin - Compare metrics across tenants
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashboardLayout } from "@/components/DashboardLayout";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useTenantAnalyticsComparison } from "@/hooks/usePlatformSettings";
import {
  compareExactMoney,
  divideExactMoneyByInteger,
  exactMoneyDisplayNumber,
  sumExactMoney,
} from "@/lib/exact-money";
import { formatMoneyWithCurrencyCode } from "@/lib/currency-code-display";

import Box from "@mui/material/Box";

type MetricType = "students" | "staff" | "revenue" | "engagement";

export default function TenantAnalyticsComparison() {
  const [selectedMetric, setSelectedMetric] = useState<MetricType>("students");
  const [selectedTenants, setSelectedTenants] = useState<string[]>([]);

  const { data: analytics, isLoading, error, } = useTenantAnalyticsComparison();

  // Calculate averages
  const avgStudents = Math.round((analytics?.reduce((sum, t) => sum + t.students, 0) || 0) / (analytics?.length || 1));
  const avgStaff = Math.round((analytics?.reduce((sum, t) => sum + t.staff, 0) || 0) / (analytics?.length || 1));
  // Averaging revenue across tenants is only valid because the backend converts
  // every tenant into ONE reporting currency; it used to average raw KES + NGN
  // + UGX sums, so the "above average" highlight below was meaningless.
  const avgRevenue = analytics?.length
    ? divideExactMoneyByInteger(
        sumExactMoney(analytics.map((tenant) => tenant.revenue), 'tenant revenue'),
        analytics.length,
      ) ?? '0.00'
    : '0.00';
  const reportingCurrency = analytics?.find((t) => t.revenueCurrency)?.revenueCurrency ?? "KES";
  const avgEngagement = Math.round((analytics?.reduce((sum, t) => sum + t.engagement, 0) || 0) / (analytics?.length || 1));

  // Get top performers for chart
  const chartData = analytics?.slice(0, 10).map((t) => ({
    name: t.name.length > 15 ? t.name.slice(0, 15) + "..." : t.name,
    value: selectedMetric === 'revenue'
      ? exactMoneyDisplayNumber(t.revenue)
      : t[selectedMetric],
  })) || [];

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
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
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Tenant Analytics Comparison</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Compare performance metrics across tenants
          </Box>
        </div>

        {/* Averages */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Students</CardTitle>
              <SchoolIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{avgStudents}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>per tenant</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Staff</CardTitle>
              <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{avgStaff}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>per tenant</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Revenue</CardTitle>
              <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatMoneyWithCurrencyCode(avgRevenue, reportingCurrency)}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>monthly</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Engagement</CardTitle>
              <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{avgEngagement}%</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>score</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Metric Selector and Chart */}
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle>Top 10 Tenants</CardTitle>
                <CardDescription>Ranked by selected metric</CardDescription>
              </div>
              <Select value={selectedMetric} onValueChange={(v) => setSelectedMetric(v as MetricType)}>
                <SelectTrigger sx={{ width: 160 }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="students">Students</SelectItem>
                  <SelectItem value="staff">Staff</SelectItem>
                  <SelectItem value="revenue">Revenue</SelectItem>
                  <SelectItem value="engagement">Engagement</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </CardHeader>
          <CardContent>
            <Box sx={{ height: '300px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="name" width={120} />
                  <Tooltip />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </CardContent>
        </Card>

        {/* Full Comparison Table */}
        <Card>
          <CardHeader>
            <CardTitle>All Tenants</CardTitle>
            <CardDescription>Click row to add to comparison</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Students</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Staff</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Revenue</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Engagement</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {analytics?.map((tenant) => (
                  <TableRow
                    key={tenant.id}
                    sx={{
                      cursor: 'pointer',
                      ...(selectedTenants.includes(tenant.id)
                        ? { backgroundColor: 'action.selected' }
                        : {}),
                    }}
                    onClick={() => {
                      if (selectedTenants.includes(tenant.id)) {
                        setSelectedTenants(selectedTenants.filter(id => id !== tenant.id));
                      } else if (selectedTenants.length < 3) {
                        setSelectedTenants([...selectedTenants, tenant.id]);
                      }
                    }}
                  >
                    <TableCell sx={{ fontWeight: 500 }}>{tenant.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>
                        {tenant.level}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box
                        component="span"
                        sx={tenant.students > avgStudents ? { color: 'success.main' } : undefined}
                      >
                        {tenant.students}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box
                        component="span"
                        sx={tenant.staff > avgStaff ? { color: 'success.main' } : undefined}
                      >
                        {tenant.staff}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box
                        component="span"
                        sx={
                          compareExactMoney(tenant.revenue, avgRevenue) === 1
                            ? { color: 'success.main' }
                            : undefined
                        }
                      >
                        {/* Was hardcoded "KES": the backend converts every
                            tenant into one reporting currency and now names it,
                            so a Nigerian school is no longer labelled KES. */}
                        {formatMoneyWithCurrencyCode(tenant.revenue, tenant.revenueCurrency ?? "KES")}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Badge variant={tenant.engagement > 70 ? "default" : tenant.engagement > 40 ? "secondary" : "destructive"}>
                        {tenant.engagement}%
                      </Badge>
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
