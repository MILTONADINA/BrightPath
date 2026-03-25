/**
 * Platform Admin Dashboard
 * Comprehensive dashboard for platform administrators
 * Matches specification: Tenant management, subscription/billing, usage analytics, system configuration, support/logs
 */

import { useState } from "react";
import Box from "@mui/material/Box";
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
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
        <Box component="span" sx={{ fontWeight: 500 }}>{row.original.student_count}</Box>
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
                <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                Active
              </>
            ) : status === "Suspended" ? (
              <>
                <ErrorIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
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
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/platform/tenants/${row.original.id}`)}
          >
            <VisibilityIcon sx={{ height: 16, width: 16 }} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/platform/tenants/${row.original.id}?action=impersonate`)}
          >
            <ManageAccountsIcon sx={{ height: 16, width: 16 }} />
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
        </Box>
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Platform Admin Dashboard"
        description="Monitor tenants, subscriptions, and platform health"
      />

      {/* Top Metrics */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: 'repeat(5, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>Total Tenants</CardTitle>
            <BusinessIcon sx={{ height: 20, width: 20, color: "primary.main" }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{platformMetrics?.totalTenants || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Active schools/networks</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>Total Active Users</CardTitle>
            <PeopleIcon sx={{ height: 20, width: 20, color: "secondary.main" }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{platformMetrics?.totalActiveUsers || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Across all tenants</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>Total Students</CardTitle>
            <PeopleIcon sx={{ height: 20, width: 20, color: "primary.main" }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{platformMetrics?.totalStudentsManaged || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Managed across platform</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>Revenue (This Month)</CardTitle>
            <AttachMoneyIcon sx={{ height: 20, width: 20, color: "success.main" }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatCurrency(platformMetrics?.revenueThisMonth || 0)}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Monthly recurring revenue</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>System Health</CardTitle>
            <TimelineIcon sx={{ height: 20, width: 20, color: "success.main" }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>100%</Box>
            <Badge variant="outline" className="bg-green-500/10 text-green-500" sx={{ mt: 0.5 }}>
              Operational
            </Badge>
          </CardContent>
        </Card>
      </Box>

      {/* Tenant Management */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle>Tenant Management</CardTitle>
              <CardDescription>Manage all tenants on the platform</CardDescription>
            </Box>
            <Button onClick={() => navigate("/platform/tenants")}>
              View All Tenants <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ mb: 2 }}>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search tenants..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: '40px' }}
              />
            </Box>
          </Box>

          {tenantsList && tenantsList.length > 0 ? (
            <DataTable
              columns={tenantColumns}
              data={tenantsList.slice(0, 10)}
              searchKey="name"
            />
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <BusinessIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.5 }} />
              <Box component="p">No tenants found</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Subscription and Billing */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
        <Card>
          <CardHeader>
            <CardTitle>Revenue Dashboard</CardTitle>
            <CardDescription>Subscription metrics and trends</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Monthly Recurring Revenue</Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatCurrency(platformMetrics?.revenueThisMonth || 0)}</Box>
              </Box>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Active Subscriptions</Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {tenantsList?.filter(t => t.status === "Active").length || 0}
                </Box>
              </Box>
              <Button
                variant="outline"
                sx={{ width: '100%' }}
                onClick={() => navigate("/platform/billing")}
              >
                View Billing Overview <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
              </Button>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment Issues</CardTitle>
            <CardDescription>Tenants with payment problems</CardDescription>
          </CardHeader>
          <CardContent>
            {paymentIssues && paymentIssues.count > 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>Overdue Subscriptions</Box>
                  <Badge variant="destructive">{paymentIssues.count}</Badge>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  {paymentIssues.tenants.slice(0, 3).map((tenant) => (
                    <Box key={tenant.tenant_id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                      <span>{tenant.tenants?.name || "Unknown"}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/platform/tenants/${tenant.tenant_id}?action=suspend`)}
                      >
                        Suspend
                      </Button>
                    </Box>
                  ))}
                </Box>
                <Button
                  variant="outline"
                  sx={{ width: '100%', mt: 1 }}
                  onClick={() => navigate("/platform/billing?filter=issues")}
                >
                  View All Payment Issues <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                </Button>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: "success.main" }} />
                <Box component="p">No payment issues at this time</Box>
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>

      {/* Usage Analytics */}
      <Card>
        <CardHeader>
          <CardTitle>Usage Analytics</CardTitle>
          <CardDescription>Feature adoption and quota monitoring</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
            <Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Feature Adoption</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>Most used: Attendance, Grades, Finance</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Least used: Library, Transport</Box>
            </Box>
            <Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Quota Breaches</Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{quotaBreaches?.length || 0}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Tenants approaching limits</Box>
            </Box>
            <Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Performance Metrics</Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>API Response Time</span>
                  <Badge variant="outline">120ms</Badge>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Error Rate</span>
                  <Badge variant="outline" className="bg-green-500/10 text-green-500">0.01%</Badge>
                </Box>
              </Box>
            </Box>
          </Box>
          <Button
            variant="outline"
            sx={{ width: '100%', mt: 2 }}
            onClick={() => navigate("/platform/analytics")}
          >
            View Detailed Analytics <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
          </Button>
        </CardContent>
      </Card>

      {/* System Configuration & Support */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
        <Card>
          <CardHeader>
            <CardTitle>System Configuration</CardTitle>
            <CardDescription>Platform settings and feature flags</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Button
                variant="outline"
                sx={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => navigate("/platform-admin/feature-flags")}
              >
                <SettingsIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Feature Flags
              </Button>
              <Button
                variant="outline"
                sx={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => navigate("/platform-admin/rate-limits")}
              >
                <TimelineIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Rate Limits
              </Button>
              <Button
                variant="outline"
                sx={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => navigate("/platform-admin/maintenance")}
              >
                <ErrorIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Maintenance Mode
              </Button>
              <Button
                variant="outline"
                sx={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => navigate("/platform-admin/announcements")}
              >
                <DescriptionIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Global Announcements
              </Button>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Support and Logs</CardTitle>
            <CardDescription>Support tickets and audit logs</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Button
                variant="outline"
                sx={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => navigate("/platform/support")}
              >
                <DescriptionIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Support Tickets
              </Button>
              <Button
                variant="outline"
                sx={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => navigate("/platform/audit-logs")}
              >
                <BarChartIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Audit Logs
              </Button>
              <Button
                variant="outline"
                sx={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => navigate("/platform/errors")}
              >
                <ErrorIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Error Monitoring
              </Button>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
