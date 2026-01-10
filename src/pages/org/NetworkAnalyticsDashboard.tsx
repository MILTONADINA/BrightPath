/**
 * Network Analytics Dashboard
 * View organization-wide analytics for network owners
 */

import BusinessIcon from "@mui/icons-material/Business";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import ReceiptIcon from "@mui/icons-material/Receipt";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useNetworkAnalytics, useOrganizations, useOrganizationTenants } from "@/hooks/useNetworkAnalytics";
import { useTranslation } from "react-i18next";

interface Organization { id: string; role: string; organization_id: string; organizations?: { id: string; name: string } }
interface Tenant { id: string; name: string; institution_level?: string; plan_instances?: { status: string }[] }

export default function NetworkAnalyticsDashboard() {
  const { t } = useTranslation('pages');
  const { data: orgsData, isLoading: orgsDataLoading, error: orgsDataError } = useOrganizations();
  const orgId = (orgsData as Organization[] | undefined)?.[0]?.organization_id;
  const { data: analytics, isLoading: analyticsLoading, error: analyticsError } = useNetworkAnalytics(orgId);
  const { data: tenants, isLoading: tenantsLoading, error: tenantsError } = useOrganizationTenants(orgId);

  const isLoading = orgsLoading || analyticsLoading || tenantsLoading;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const typedTenants = (tenants || []) as Tenant[];
  const activeSchools = typedTenants.filter(t => t.plan_instances?.some(p => p.status === "active"));

  return (
    <div className="space-y-6">
      <PageHeader title="Network Analytics" description="View organization-wide analytics" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Institutions</CardTitle>
            <BusinessIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{analytics?.total_institutions || typedTenants.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            <SchoolIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{analytics?.total_students || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Invoices</CardTitle>
            <ReceiptIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{analytics?.total_active_invoices || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue (Month)</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{analytics?.total_revenue_month?.toLocaleString() || 0}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Institutions</CardTitle><CardDescription>{typedTenants.length} schools</CardDescription></CardHeader>
        <CardContent>
          {typedTenants.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Level</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTenants.slice(0, 20).map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell>{t.institution_level || "-"}</TableCell>
                    <TableCell className="text-center">
                      <Badge className={t.plan_instances?.some(p => p.status === "active") ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                        {t.plan_instances?.some(p => p.status === "active") ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><BusinessIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No institutions</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
