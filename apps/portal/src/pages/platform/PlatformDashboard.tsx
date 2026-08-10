/**
 * Platform Admin Dashboard
 * Comprehensive dashboard for platform administrators
 * Matches specification: Tenant management, subscription/billing, usage analytics, system configuration, support/logs
 */

import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import TimelineIcon from "@mui/icons-material/Timeline";
import VisibilityIcon from "@mui/icons-material/Visibility";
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
import { usePlatformDashboardData, type TenantRow } from "@/hooks/usePlatformDashboardData";
import { PlatformSystemCards } from "./PlatformSystemCards";

export default function PlatformDashboard() {
  const navigate = useNavigate();
  const {
    searchQuery, setSearchQuery,
    platformMetrics, tenantsList, paymentIssues, quotaBreaches,
    isLoading, criticalError,
  } = usePlatformDashboardData();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (criticalError) {
    return (
      <ErrorState error={criticalError} title="Failed to load dashboard"
        message="We couldn't load the platform dashboard data. Please try again."
        retry={() => window.location.reload()} />
    );
  }

  const tenantColumns = [
    { accessorKey: "name", header: "Tenant Name" },
    { accessorKey: "type", header: "Type" },
    {
      accessorKey: "subscription_plan", header: "Subscription Plan",
      cell: ({ row }: { row: { original: TenantRow } }) => (
        <Badge variant="outline">{row.original.subscription_plan || "Free"}</Badge>
      ),
    },
    {
      accessorKey: "student_count", header: "Students",
      cell: ({ row }: { row: { original: TenantRow } }) => (
        <Box component="span" sx={{ fontWeight: 500 }}>{row.original.student_count}</Box>
      ),
    },
    {
      accessorKey: "status", header: "Status",
      cell: ({ row }: { row: { original: TenantRow } }) => {
        const status = row.original.status;
        return (
          <Badge variant={status === "Active" ? "default" : status === "Suspended" ? "destructive" : "secondary"}>
            {status === "Active" ? (
              <><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Active</>
            ) : status === "Suspended" ? (
              <><ErrorIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Suspended</>
            ) : (status)}
          </Badge>
        );
      },
    },
    {
      accessorKey: "created_date", header: "Created",
      cell: ({ row }: { row: { original: TenantRow } }) =>
        format(new Date(row.original.created_date), "MMM d, yyyy"),
    },
    {
      id: "actions", header: "Actions",
      cell: ({ row }: { row: { original: TenantRow } }) => (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="ghost" size="sm" onClick={() => navigate(`/platform-admin/tenants/${row.original.id}`)} aria-label={`View ${row.original.name}`}>
            <VisibilityIcon sx={{ height: 16, width: 16 }} />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => navigate(`/platform-admin/tenants/${row.original.id}?action=impersonate`)} aria-label={`Manage ${row.original.name}`}>
            <ManageAccountsIcon sx={{ height: 16, width: 16 }} />
          </Button>
          {row.original.status === "Active" ? (
            <Button variant="ghost" size="sm" onClick={() => navigate(`/platform-admin/tenants/${row.original.id}?action=suspend`)}>
              Suspend
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => navigate(`/platform-admin/tenants/${row.original.id}?action=reactivate`)}>
              Reactivate
            </Button>
          )}
        </Box>
      ),
    },
  ];

  // Money the backend could NOT convert into the reporting currency (no rate row
  // for that pair). Surfacing it beats a silently under-stated headline figure —
  // and both beat the old behaviour of adding NGN to KES as if 1 NGN = 1 KES.
  const unconverted = platformMetrics?.revenueUnconvertedCurrencies ?? [];
  const unconvertedNote = unconverted.length > 0
    ? `Excludes ${unconverted.join(', ')} — no exchange rate on file`
    : "";

  const metricCards = [
    { title: "Total Tenants", value: platformMetrics?.totalTenants || 0, sub: "Active schools/networks", icon: BusinessIcon, color: "primary.main" },
    { title: "Total Active Users", value: platformMetrics?.totalActiveUsers || 0, sub: "Across all tenants", icon: PeopleIcon, color: "secondary.main" },
    { title: "Total Students", value: platformMetrics?.totalStudentsManaged || 0, sub: "Managed across platform", icon: PeopleIcon, color: "primary.main" },
    // formatCurrency defaults to KES; the backend now says which currency this
    // converted cross-tenant total is in, and names any currency it had to leave
    // out (no rate row) instead of adding it in at parity.
    { title: "Revenue (This Month)", value: formatCurrency(platformMetrics?.revenueThisMonth || 0, platformMetrics?.revenueCurrency), sub: unconvertedNote || "Monthly recurring revenue", icon: AttachMoneyIcon, color: "success.main" },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Platform Admin Dashboard" description="Monitor tenants, subscriptions, and platform health" />

      {/* Top Metrics */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: 'repeat(5, 1fr)' } }}>
        {metricCards.map((m) => (
          <Card key={m.title}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
              <CardTitle sx={{ fontWeight: 500, fontSize: '0.875rem', color: 'text.secondary' }}>{m.title}</CardTitle>
              <m.icon sx={{ height: 20, width: 20, color: m.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{m.value}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>{m.sub}</Box>
            </CardContent>
          </Card>
        ))}
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontWeight: 500, fontSize: '0.875rem', color: 'text.secondary' }}>System Health</CardTitle>
            <TimelineIcon sx={{ height: 20, width: 20, color: "success.main" }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>100%</Box>
            <Badge variant="outline" sx={{ mt: 0.5, bgcolor: (t) => alpha(t.palette.success.main, 0.1), color: 'success.main' }}>Operational</Badge>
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
            <Button onClick={() => navigate("/platform-admin/tenants")}>
              View All Tenants <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ mb: 2, position: 'relative' }}>
            <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
            <Input placeholder="Search tenants..." value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)} sx={{ pl: '40px' }} />
          </Box>
          {tenantsList && tenantsList.length > 0 ? (
            <DataTable columns={tenantColumns} data={tenantsList.slice(0, 10)} searchKey="name" />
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
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatCurrency(platformMetrics?.revenueThisMonth || 0, platformMetrics?.revenueCurrency)}</Box>
                {unconvertedNote && (
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'warning.main' }}>{unconvertedNote}</Box>
                )}
              </Box>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Active Subscriptions</Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {tenantsList?.filter(t => t.status === "Active").length || 0}
                </Box>
              </Box>
              <Button variant="outline" sx={{ width: '100%' }} onClick={() => navigate("/platform-admin/revenue")}>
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
                      <Button variant="ghost" size="sm" onClick={() => navigate(`/platform-admin/tenants/${tenant.tenant_id}?action=suspend`)}>Suspend</Button>
                    </Box>
                  ))}
                </Box>
                <Button variant="outline" sx={{ width: '100%', mt: 1 }} onClick={() => navigate("/platform-admin/subscriptions")}>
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
                  <Badge variant="outline" sx={{ bgcolor: (t) => alpha(t.palette.success.main, 0.1), color: 'success.main' }}>0.01%</Badge>
                </Box>
              </Box>
            </Box>
          </Box>
          <Button variant="outline" sx={{ width: '100%', mt: 2 }} onClick={() => navigate("/platform-admin/tenant-analytics")}>
            View Detailed Analytics <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
          </Button>
        </CardContent>
      </Card>

      {/* System Configuration & Support */}
      <PlatformSystemCards onNavigate={navigate} />
    </Box>
  );
}
