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
import { useTranslation } from "react-i18next";

type MetricType = "students" | "staff" | "revenue" | "engagement";

export default function TenantAnalyticsComparison() {
  const { t } = useTranslation('pages');
  const [selectedMetric, setSelectedMetric] = useState<MetricType>("students");
  const [selectedTenants, setSelectedTenants] = useState<string[]>([]);

  const { data: analytics, isLoading, error: analyticsError } = useTenantAnalyticsComparison();

  // Calculate averages
  const avgStudents = Math.round((analytics?.reduce((sum, t) => sum + t.students, 0) || 0) / (analytics?.length || 1));
  const avgStaff = Math.round((analytics?.reduce((sum, t) => sum + t.staff, 0) || 0) / (analytics?.length || 1));
  const avgRevenue = Math.round((analytics?.reduce((sum, t) => sum + t.revenue, 0) || 0) / (analytics?.length || 1));
  const avgEngagement = Math.round((analytics?.reduce((sum, t) => sum + t.engagement, 0) || 0) / (analytics?.length || 1));

  // Get top performers for chart
  const chartData = analytics?.slice(0, 10).map((t) => ({
    name: t.name.length > 15 ? t.name.slice(0, 15) + "..." : t.name,
    value: t[selectedMetric],
  })) || [];

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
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
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Tenant Analytics Comparison</h1>
          <p className="text-muted-foreground">
            Compare performance metrics across tenants
          </p>
        </div>

        {/* Averages */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Students</CardTitle>
              <SchoolIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{avgStudents}</div>
              <p className="text-xs text-muted-foreground">per tenant</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Staff</CardTitle>
              <PeopleIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{avgStaff}</div>
              <p className="text-xs text-muted-foreground">per tenant</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Revenue</CardTitle>
              <AttachMoneyIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">KES {avgRevenue.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">monthly</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Engagement</CardTitle>
              <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{avgEngagement}%</div>
              <p className="text-xs text-muted-foreground">score</p>
            </CardContent>
          </Card>
        </div>

        {/* Metric Selector and Chart */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Top 10 Tenants</CardTitle>
                <CardDescription>Ranked by selected metric</CardDescription>
              </div>
              <Select value={selectedMetric} onValueChange={(v) => setSelectedMetric(v as MetricType)}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="students">Students</SelectItem>
                  <SelectItem value="staff">Staff</SelectItem>
                  <SelectItem value="revenue">Revenue</SelectItem>
                  <SelectItem value="engagement">Engagement</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="name" width={120} />
                  <Tooltip />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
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
                  <TableHead className="text-right">Students</TableHead>
                  <TableHead className="text-right">Staff</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Engagement</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {analytics?.map((tenant) => (
                  <TableRow
                    key={tenant.id}
                    className={`cursor-pointer ${selectedTenants.includes(tenant.id) ? "bg-primary/10" : ""}`}
                    onClick={() => {
                      if (selectedTenants.includes(tenant.id)) {
                        setSelectedTenants(selectedTenants.filter(id => id !== tenant.id));
                      } else if (selectedTenants.length < 3) {
                        setSelectedTenants([...selectedTenants, tenant.id]);
                      }
                    }}
                  >
                    <TableCell className="font-medium">{tenant.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {tenant.level}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className={tenant.students > avgStudents ? "text-green-600" : ""}>
                        {tenant.students}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className={tenant.staff > avgStaff ? "text-green-600" : ""}>
                        {tenant.staff}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className={tenant.revenue > avgRevenue ? "text-green-600" : ""}>
                        KES {tenant.revenue.toLocaleString()}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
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
      </div>
    </DashboardLayout>
  );
}
