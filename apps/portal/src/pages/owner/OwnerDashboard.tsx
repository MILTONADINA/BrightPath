/**
 * Owner/Network Dashboard
 * Comprehensive dashboard for school network administrators
 */

import { useState } from "react";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BlockIcon from "@mui/icons-material/Block";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SearchIcon from "@mui/icons-material/Search";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { SuspendSchoolDialog } from "@/components/owner/SuspendSchoolDialog";
import { Input } from "@/components/ui/input";
import { useOwnerDashboardData } from "@/hooks/useOwnerDashboardData";
import { RetryError } from "@/components/common/RetryError";
import { OwnerOverviewCard, NetworkMetricsCard } from "@/components/owner/OwnerStatsCards";
import type { DashboardSchoolItem } from "@/lib/api/owner";

export default function OwnerDashboard() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState<DashboardSchoolItem | null>(null);

  const {
    ownerContext,
    networkStats,
    statsError,
    retryStats,
    subscription,
    schoolsList,
    schoolsError,
    retrySchools,
    networkMetrics,
    metricsError,
    retryMetrics,
    isLoading,
  } = useOwnerDashboardData(searchQuery);

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  const safeNavigate = (path: string) => {
    try {
      void navigate(path); // void: router navigation does not reject unhandled
    } catch (error) {
      import("@/lib/production-logger")
        .then(({ prodConsole }) => { prodConsole.error("[OwnerDashboard] Navigation error:", error); })
        .catch(() => {});
    }
  };

  const schoolColumns = [
    {
      accessorKey: "name",
      header: "School Name",
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) => (
        <Box component="p" sx={{ fontWeight: 500 }}>{row.original.name}</Box>
      ),
    },
    {
      accessorKey: "principal_name",
      header: "Principal",
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) =>
        row.original.principal_name || (
          <Button variant="link" size="sm" sx={{ height: 'auto', p: 0 }} onClick={() => safeNavigate(`/owner/assign-principals?school=${row.original.id}`)}>
            Assign Principal
          </Button>
        ),
    },
    {
      accessorKey: "student_count",
      header: "Students",
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) => (
        <Box component="span" sx={{ fontWeight: 500 }}>{row.original.student_count}</Box>
      ),
    },
    {
      accessorKey: "staff_count",
      header: "Staff",
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) => (
        <Box component="span" sx={{ fontWeight: 500 }}>{row.original.staff_count}</Box>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) => {
        const status = row.original.status;
        return (
          <Badge variant={status === "active" ? "default" : status === "suspended" ? "destructive" : "secondary"}>
            {status === "active" ? (<><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Active</>) :
             status === "suspended" ? (<><ErrorIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Suspended</>) : status}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) => (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="ghost" size="sm" onClick={() => safeNavigate(`/owner/schools/${row.original.id}`)}>View Details</Button>
          {row.original.status === "active" ? (
            <Button variant="ghost" size="sm" onClick={() => { setSelectedSchool(row.original); setSuspendDialogOpen(true); }} sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}>
              <BlockIcon sx={{ height: 16, width: 16, mr: 0.5 }} />Suspend
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => { setSelectedSchool(row.original); setSuspendDialogOpen(true); }} sx={{ color: 'success.main', '&:hover': { color: 'success.dark' } }}>
              <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />Reactivate
            </Button>
          )}
        </Box>
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Network Dashboard"
        description={
          statsError || !networkStats
            ? "Network size unavailable"
            : `Managing ${networkStats.totalSchools} schools across your network`
        }
      />

      {/* INV-TRUTH-001: a failed stats read is a failure, not a network of
          zero schools/students/staff. */}
      {statsError || !networkStats ? (
        <RetryError
          error="Network totals could not be loaded. This is NOT a network of zero schools — retry once you are back online."
          onRetry={() => void retryStats()}
        />
      ) : (
        <OwnerOverviewCard
          organizationName={ownerContext?.organization_name || "Your organization"}
          totalSchools={networkStats.totalSchools}
          totalStudents={networkStats.totalStudents}
          totalStaff={networkStats.totalStaff}
          subscriptionName={subscription?.plan_catalog?.display_name || "Free Tier"}
          renewalDate={subscription?.current_period_end || null}
        />
      )}

      {metricsError ? (
        <RetryError
          error="Network metrics could not be loaded. No enrolment or collection figures are available for this period."
          onRetry={() => void retryMetrics()}
        />
      ) : networkMetrics ? (
        <NetworkMetricsCard
          recentEnrollments={networkMetrics.recentEnrollments}
          collectionRates={networkMetrics.collectionRates}
          onViewAnalytics={() => safeNavigate("/owner/analytics")}
        />
      ) : null}

      {/* School List */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle>Schools</CardTitle>
              <CardDescription>Manage schools in your network</CardDescription>
            </Box>
            <Button onClick={() => safeNavigate("/owner/schools?action=add")}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />Add New School
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ mb: 2 }}>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input placeholder="Search schools..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} sx={{ pl: 5 }} />
            </Box>
          </Box>
          {schoolsError ? (
            <RetryError
              error="The schools list could not be loaded. This is NOT an empty network — retry once you are back online."
              onRetry={() => void retrySchools()}
            />
          ) : schoolsList && schoolsList.length > 0 ? (
            <DataTable columns={schoolColumns} data={schoolsList} searchKey="name" />
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No schools in your network yet</p>
              <Button variant="outline" sx={{ mt: 2 }} onClick={() => safeNavigate("/owner/schools?action=add")}>
                <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />Add Your First School
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common network management tasks</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
            <Button variant="outline" sx={{ height: '5rem', display: 'flex', flexDirection: 'column', gap: 1 }} onClick={() => safeNavigate("/owner/schools?action=add")}>
              <AddIcon sx={{ height: 20, width: 20 }} /><span>Add New School</span>
            </Button>
            <Button variant="outline" sx={{ height: '5rem', display: 'flex', flexDirection: 'column', gap: 1 }} onClick={() => safeNavigate("/owner/assign-principals")}>
              <PersonAddIcon sx={{ height: 20, width: 20 }} /><span>Invite Principal</span>
            </Button>
            <Button variant="outline" sx={{ height: '5rem', display: 'flex', flexDirection: 'column', gap: 1 }} onClick={() => safeNavigate("/owner/analytics")}>
              <TrendingUpIcon sx={{ height: 20, width: 20 }} /><span>Network Analytics</span>
            </Button>
            <Button variant="outline" sx={{ height: '5rem', display: 'flex', flexDirection: 'column', gap: 1 }} onClick={() => safeNavigate("/owner/billing")}>
              <AttachMoneyIcon sx={{ height: 20, width: 20 }} /><span>Manage Billing</span>
            </Button>
          </Box>
        </CardContent>
      </Card>

      {selectedSchool && (
        <SuspendSchoolDialog
          open={suspendDialogOpen}
          onClose={() => { setSuspendDialogOpen(false); setSelectedSchool(null); }}
          schoolId={selectedSchool.id}
          schoolName={selectedSchool.name}
          isSuspended={selectedSchool.status === "suspended"}
        />
      )}
    </Box>
  );
}
