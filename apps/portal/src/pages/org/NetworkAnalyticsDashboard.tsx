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
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useNetworkAnalytics, useOrganizations, useOrganizationTenants } from "@/hooks/useNetworkAnalytics";

import Box from "@mui/material/Box";

interface Organization { id: string; role: string; organization_id: string; organizations?: { id: string; name: string } }
interface Tenant { id: string; name: string; institution_level?: string; plan_instances?: { status: string }[] }

export default function NetworkAnalyticsDashboard() {
  const { data: orgsData, isLoading: orgsLoading, error: orgsError } = useOrganizations();
  const organizations = useMemo(
    () => (orgsData ?? []) as Organization[],
    [orgsData],
  );
  const [orgId, setOrgId] = useState("");
  useEffect(() => {
    if (organizations.length === 1) {
      setOrgId(organizations[0].organization_id);
    } else if (orgId && !organizations.some((o) => o.organization_id === orgId)) {
      setOrgId("");
    }
  }, [organizations, orgId]);
  const { data: analytics, isLoading: analyticsLoading, error: analyticsError } = useNetworkAnalytics(orgId);
  const { data: tenants, isLoading: tenantsLoading, error: tenantsError } = useOrganizationTenants(orgId);

  const isLoading = orgsLoading || analyticsLoading || tenantsLoading;
  // Surface ANY of the three query failures (incl. authz/API errors) as an
  // honest error state instead of a fake all-zero dashboard.
  const error = orgsError || analyticsError || tenantsError;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const _activeSchools = typedTenants.filter(t => t.plan_instances?.some(p => p.status === "active"));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Network Analytics" description="View organization-wide analytics" />

      {organizations.length > 1 && (
        <FormControl sx={{ maxWidth: 360 }}>
          <InputLabel id="network-organization-label">Organization</InputLabel>
          <Select
            labelId="network-organization-label"
            label="Organization"
            value={orgId}
            onChange={(event) => setOrgId(event.target.value)}
          >
            {organizations.map((organization) => (
              <MenuItem
                key={organization.organization_id}
                value={organization.organization_id}
              >
                {organization.organizations?.name || organization.organization_id}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      )}

      {!orgId ? (
        <Card>
          <CardContent sx={{ py: 4, color: "text.secondary" }}>
            {organizations.length > 1
              ? "Select an organization to view its network analytics."
              : "No organization is available for this account."}
          </CardContent>
        </Card>
      ) : (
        <>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Institutions</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{analytics?.total_institutions || typedTenants.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{analytics?.total_students || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Invoices</CardTitle>
            <ReceiptIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{analytics?.total_active_invoices || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Revenue (Month)</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{analytics?.total_revenue_month?.toLocaleString() || 0}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Institutions</CardTitle><CardDescription>{typedTenants.length} schools</CardDescription></CardHeader>
        <CardContent>
          {typedTenants.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Level</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTenants.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{t.name}</TableCell>
                    <TableCell>{t.institution_level || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge sx={t.plan_instances?.some(p => p.status === "active") ? { bgcolor: 'success.light', color: 'success.dark' } : { bgcolor: 'grey.100', color: 'text.secondary' }}>
                        {t.plan_instances?.some(p => p.status === "active") ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No institutions</p></Box>)}
        </CardContent>
      </Card>
        </>
      )}
    </Box>
  );
}
