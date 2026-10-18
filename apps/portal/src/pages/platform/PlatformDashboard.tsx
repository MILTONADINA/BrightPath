/**
 * Platform Admin Dashboard
 * Comprehensive dashboard for platform administrators
 * Matches specification: Tenant management, subscription/billing, usage analytics, system configuration, support/logs
 */

import Box from "@mui/material/Box";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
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
import { formatMoneyWithCurrencySymbol } from "@/lib/currency-code-display";
import { format } from "date-fns";
import { usePlatformDashboardData, type TenantRow } from "@/hooks/usePlatformDashboardData";
import { PlatformSystemCards } from "./PlatformSystemCards";
import {
  PlatformPaymentIssuesCard,
  PlatformSystemHealthCard,
  PlatformUsageAnalyticsCard,
} from "./PlatformObservabilityPanels";

export default function PlatformDashboard() {
  const navigate = useNavigate();
  const {
    searchQuery, setSearchQuery,
    platformMetrics, tenantsList,
    paymentIssues, paymentIssuesLoading, paymentIssuesError, refetchPaymentIssues,
    quotaBreaches, quotaBreachesLoading, quotaBreachesError, refetchQuotaBreaches,
    systemHealth, systemHealthLoading, systemHealthError, refetchSystemHealth,
    isLoading, criticalError,
  } = usePlatformDashboardData();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (criticalError || !platformMetrics || !tenantsList) {
    return (
      <ErrorState error={criticalError || new Error("Platform dashboard data unavailable")} title="Failed to load dashboard"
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
          <Badge variant={status === "active" ? "default" : status === "suspended" ? "destructive" : "secondary"}>
            {status === "active" ? (
              <><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Active</>
            ) : status === "suspended" ? (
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
          <Button variant="ghost" size="sm" onClick={() => { void navigate(`/platform-admin/tenants/${row.original.id}`); /* navigate result is handled by the router */ }} aria-label={`View ${row.original.name}`}>
            <VisibilityIcon sx={{ height: 16, width: 16 }} />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => { void navigate(`/platform-admin/tenants/${row.original.id}?action=impersonate`); /* navigate result is handled by the router */ }} aria-label={`Manage ${row.original.name}`}>
            <ManageAccountsIcon sx={{ height: 16, width: 16 }} />
          </Button>
          {row.original.status === "active" ? (
            <Button variant="ghost" size="sm" onClick={() => { void navigate(`/platform-admin/tenants/${row.original.id}?action=suspend`); /* navigate result is handled by the router */ }}>
              Suspend
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => { void navigate(`/platform-admin/tenants/${row.original.id}?action=reactivate`); /* navigate result is handled by the router */ }}>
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
  const unconverted = platformMetrics.revenueUnconvertedCurrencies ?? [];
  const unconvertedNote = unconverted.length > 0
    ? `Excludes ${unconverted.join(', ')} — no exchange rate on file`
    : "";
  const revenueThisMonth = platformMetrics.revenueCurrency
    ? formatMoneyWithCurrencySymbol(
        platformMetrics.revenueThisMonth,
        platformMetrics.revenueCurrency,
      )
    : 'Amount unavailable';

  const metricCards = [
    { title: "Total Tenants", value: platformMetrics.totalTenants, sub: "Active schools/networks", icon: BusinessIcon, color: "primary.main" },
    { title: "Total Active Users", value: platformMetrics.totalActiveUsers, sub: "Across all tenants", icon: PeopleIcon, color: "secondary.main" },
    { title: "Total Students", value: platformMetrics.totalStudentsManaged, sub: "Managed across platform", icon: PeopleIcon, color: "primary.main" },
    // The backend says which currency this converted cross-tenant total is in,
    // and names any currency it had to leave out instead of adding it at parity.
    { title: "Revenue (This Month)", value: revenueThisMonth, sub: unconvertedNote || "Monthly recurring revenue", icon: AttachMoneyIcon, color: "success.main" },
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
        <PlatformSystemHealthCard
          health={systemHealth}
          isLoading={systemHealthLoading}
          error={systemHealthError}
          onRetry={() => void refetchSystemHealth()}
        />
      </Box>

      {/* Tenant Management */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle>Tenant Management</CardTitle>
              <CardDescription>Manage all tenants on the platform</CardDescription>
            </Box>
            <Button onClick={() => { void navigate("/platform-admin/tenants"); /* navigate result is handled by the router */ }}>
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
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{revenueThisMonth}</Box>
                {unconvertedNote && (
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'warning.main' }}>{unconvertedNote}</Box>
                )}
              </Box>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Active Subscriptions</Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {platformMetrics.activeSubscriptions}
                </Box>
              </Box>
              <Button variant="outline" sx={{ width: '100%' }} onClick={() => { void navigate("/platform-admin/revenue"); /* navigate result is handled by the router */ }}>
                View Billing Overview <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
              </Button>
            </Box>
          </CardContent>
        </Card>

        <PlatformPaymentIssuesCard
          paymentIssues={paymentIssues}
          isLoading={paymentIssuesLoading}
          error={paymentIssuesError}
          onRetry={() => void refetchPaymentIssues()}
          onNavigate={(to) => { void navigate(to); /* navigate result is handled by the router */ }}
        />
      </Box>

      {/* Usage Analytics */}
      <PlatformUsageAnalyticsCard
        quotaBreaches={quotaBreaches}
        isLoading={quotaBreachesLoading}
        error={quotaBreachesError}
        onRetry={() => void refetchQuotaBreaches()}
        onNavigate={(to) => { void navigate(to); /* navigate result is handled by the router */ }}
      />

      {/* System Configuration & Support */}
      <PlatformSystemCards onNavigate={(to) => { void navigate(to); /* navigate result is handled by the router */ }} />
    </Box>
  );
}
