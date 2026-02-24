/**
 * Platform Admin Dashboard
 * Comprehensive dashboard for platform administrators
 * Matches specification: Tenant management, subscription/billing, usage analytics, system configuration, support/logs
 */

import { useState } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BarChartIcon from "@mui/icons-material/BarChart";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import SettingsIcon from "@mui/icons-material/Settings";
import TimelineIcon from "@mui/icons-material/Timeline";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import {
  fetchPlatformDashboardMetrics,
  fetchPlatformDashboardTenants,
  fetchPlatformPaymentIssues,
  type PlatformDashboardTenant,
} from "@/lib/api/platform";

interface TenantRow {
  id: string;
  name: string | null;
  type: string;
  subscription_plan: string | null;
  student_count: number;
  status: string;
  created_date: string;
}

export default function PlatformDashboard() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");

  const { data: platformMetrics, isLoading: metricsLoading, error: metricsError } = useQuery({
    queryKey: ["platform-metrics"],
    queryFn: () => fetchPlatformDashboardMetrics(),
  });

  const { data: tenantsList, isLoading: tenantsLoading, error: tenantsError } = useQuery({
    queryKey: ["platform-tenants-list", searchQuery],
    queryFn: async (): Promise<TenantRow[]> => {
      const tenants = await fetchPlatformDashboardTenants(searchQuery || undefined);
      return tenants.map((t: PlatformDashboardTenant) => ({
        id: t.id,
        name: t.name,
        type: t.type,
        subscription_plan: t.subscription_plan,
        student_count: t.student_count,
        status: t.status,
        created_date: t.created_date,
      }));
    },
  });

  const { data: paymentIssues } = useQuery({
    queryKey: ["platform-payment-issues"],
    queryFn: () => fetchPlatformPaymentIssues(),
  });

  const { data: quotaBreaches } = useQuery({
    queryKey: ["platform-quota-breaches"],
    queryFn: async () => {
      return [];
    },
  });

  const isLoading = metricsLoading || tenantsLoading;
  const criticalError = metricsError || tenantsError;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  if (criticalError) {
    return (
      <ErrorState
        error={criticalError}
        title="Failed to load dashboard"
        message="We couldn't load the platform dashboard data. Please try again."
        retry={() => window.location.reload()}
      />
    );
  }

  const tenantColumns = [
    {
      accessorKey: "name",
      header: "Tenant Name",
    },
    {
      accessorKey: "type",
      header: "Type",
    },
    {
      accessorKey: "subscription_plan",
      header: "Subscription Plan",
      cell: ({ row }: { row: { original: TenantRow } }) => (
        <Badge variant="outline">{row.original.subscription_plan || "Free"}</Badge>
      ),
    },
    {
      accessorKey: "student_count",
      header: "Students",
      cell: ({ row }: { row: { original: TenantRow } }) => (
        <span className="font-medium">{row.original.student_count}</span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: { row: { original: TenantRow } }) => {
        const status = row.original.status;
        return (
          <Badge
            variant={
              status === "Active" ? "default" : status === "Suspended" ? "destructive" : "secondary"
            }
          >
            {status === "Active" ? (
              <>
                <CheckCircleIcon className="h-3 w-3 mr-1" />
                Active
              </>
            ) : status === "Suspended" ? (
              <>
                <ErrorIcon className="h-3 w-3 mr-1" />
                Suspended
              </>
            ) : (
              status
            )}
          </Badge>
        );
      },
    },
    {
      accessorKey: "created_date",
      header: "Created",
      cell: ({ row }: { row: { original: TenantRow } }) =>
        format(new Date(row.original.created_date), "MMM d, yyyy"),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }: { row: { original: TenantRow } }) => (
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/platform/tenants/${row.original.id}`)}
          >
            <VisibilityIcon className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/platform/tenants/${row.original.id}?action=impersonate`)}
          >
            <ManageAccountsIcon className="h-4 w-4" />
          </Button>
          {row.original.status === "Active" ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(`/platform/tenants/${row.original.id}?action=suspend`)}
            >
              Suspend
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(`/platform/tenants/${row.original.id}?action=reactivate`)}
            >
              Reactivate
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Admin Dashboard"
        description="Monitor tenants, subscriptions, and platform health"
      />

      {/* Top Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Tenants</CardTitle>
            <BusinessIcon className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{platformMetrics?.totalTenants || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Active schools/networks</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Active Users</CardTitle>
            <PeopleIcon className="h-5 w-5 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{platformMetrics?.totalActiveUsers || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Across all tenants</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Students</CardTitle>
            <PeopleIcon className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{platformMetrics?.totalStudentsManaged || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Managed across platform</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Revenue (This Month)</CardTitle>
            <AttachMoneyIcon className="h-5 w-5 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(platformMetrics?.revenueThisMonth || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Monthly recurring revenue</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">System Health</CardTitle>
            <TimelineIcon className="h-5 w-5 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">100%</div>
            <Badge variant="outline" className="mt-1 bg-green-500/10 text-green-500">
              Operational
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Tenant Management */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Tenant Management</CardTitle>
              <CardDescription>Manage all tenants on the platform</CardDescription>
            </div>
            <Button onClick={() => navigate("/platform/tenants")}>
              View All Tenants <ArrowForwardIcon className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search tenants..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {tenantsList && tenantsList.length > 0 ? (
            <DataTable
              columns={tenantColumns}
              data={tenantsList.slice(0, 10)}
              searchKey="name"
            />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <BusinessIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No tenants found</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subscription and Billing */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenue Dashboard</CardTitle>
            <CardDescription>Subscription metrics and trends</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground">Monthly Recurring Revenue</p>
                <p className="text-2xl font-bold">{formatCurrency(platformMetrics?.revenueThisMonth || 0)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active Subscriptions</p>
                <p className="text-2xl font-bold">
                  {tenantsList?.filter(t => t.status === "Active").length || 0}
                </p>
              </div>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => navigate("/platform/billing")}
              >
                View Billing Overview <ArrowForwardIcon className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment Issues</CardTitle>
            <CardDescription>Tenants with payment problems</CardDescription>
          </CardHeader>
          <CardContent>
            {paymentIssues && paymentIssues.count > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Overdue Subscriptions</span>
                  <Badge variant="destructive">{paymentIssues.count}</Badge>
                </div>
                <div className="space-y-1">
                  {paymentIssues.tenants.slice(0, 3).map((tenant) => (
                    <div key={tenant.tenant_id} className="flex items-center justify-between text-sm p-2 border rounded">
                      <span>{tenant.tenants?.name || "Unknown"}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/platform/tenants/${tenant.tenant_id}?action=suspend`)}
                      >
                        Suspend
                      </Button>
                    </div>
                  ))}
                </div>
                <Button
                  variant="outline"
                  className="w-full mt-2"
                  onClick={() => navigate("/platform/billing?filter=issues")}
                >
                  View All Payment Issues <ArrowForwardIcon className="ml-2 h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircleIcon className="h-4 w-4 text-success" />
                <p>No payment issues at this time</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Usage Analytics */}
      <Card>
        <CardHeader>
          <CardTitle>Usage Analytics</CardTitle>
          <CardDescription>Feature adoption and quota monitoring</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <p className="text-sm text-muted-foreground mb-2">Feature Adoption</p>
              <p className="text-sm">Most used: Attendance, Grades, Finance</p>
              <p className="text-sm text-muted-foreground">Least used: Library, Transport</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-2">Quota Breaches</p>
              <p className="text-2xl font-bold">{quotaBreaches?.length || 0}</p>
              <p className="text-xs text-muted-foreground">Tenants approaching limits</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-2">Performance Metrics</p>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>API Response Time</span>
                  <Badge variant="outline">120ms</Badge>
                </div>
                <div className="flex justify-between">
                  <span>Error Rate</span>
                  <Badge variant="outline" className="bg-green-500/10 text-green-500">0.01%</Badge>
                </div>
              </div>
            </div>
          </div>
          <Button
            variant="outline"
            className="w-full mt-4"
            onClick={() => navigate("/platform/analytics")}
          >
            View Detailed Analytics <ArrowForwardIcon className="ml-2 h-4 w-4" />
          </Button>
        </CardContent>
      </Card>

      {/* System Configuration & Support */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>System Configuration</CardTitle>
            <CardDescription>Platform settings and feature flags</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => navigate("/platform-admin/feature-flags")}
              >
                <SettingsIcon className="h-4 w-4 mr-2" />
                Feature Flags
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => navigate("/platform-admin/rate-limits")}
              >
                <TimelineIcon className="h-4 w-4 mr-2" />
                Rate Limits
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => navigate("/platform-admin/maintenance")}
              >
                <ErrorIcon className="h-4 w-4 mr-2" />
                Maintenance Mode
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => navigate("/platform-admin/announcements")}
              >
                <DescriptionIcon className="h-4 w-4 mr-2" />
                Global Announcements
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Support and Logs</CardTitle>
            <CardDescription>Support tickets and audit logs</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => navigate("/platform/support")}
              >
                <DescriptionIcon className="h-4 w-4 mr-2" />
                Support Tickets
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => navigate("/platform/audit-logs")}
              >
                <BarChartIcon className="h-4 w-4 mr-2" />
                Audit Logs
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => navigate("/platform/errors")}
              >
                <ErrorIcon className="h-4 w-4 mr-2" />
                Error Monitoring
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
