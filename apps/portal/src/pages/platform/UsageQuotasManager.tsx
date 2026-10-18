/**
 * Usage Quotas Manager
 * Platform Admin - Set and monitor storage, SMS, student limits per plan
 */

import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";

import PeopleIcon from "@mui/icons-material/People";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useUsageQuotasData } from "@/hooks/usePlatformSettings";
import { QUOTA_BREACH_RESULT_CAP, type PlanQuota } from "@/lib/api/platform";

import Box from "@mui/material/Box";
import { getUsagePercent, getUsageColor } from "./usageQuotasDefaults";

interface UsageCellProps {
  used: number;
  limit: number;
  unit?: string;
  fractionDigits?: number;
}

function UsageCell({ used, limit, unit = "", fractionDigits = 0 }: UsageCellProps) {
  // INV-TRUTH-002: the breach feed populates only the breached counter and
  // zero-fills untouched fields. That 0/0 sentinel means "not reported", not
  // measured zero usage against a zero allowance.
  if (used === 0 && limit === 0) {
    return <TableCell><Box component="span" aria-label="Not reported" sx={{ color: 'text.secondary' }}>—</Box></TableCell>;
  }

  const percent = getUsagePercent(used, limit);
  const displayedUsed = fractionDigits ? used.toFixed(fractionDigits) : used;
  return (
    <TableCell>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        <Box component="span" sx={{ fontSize: '0.75rem', color: getUsageColor(percent) }}>
          {displayedUsed}/{limit === -1 ? "∞" : limit}{unit}
        </Box>
        <Progress value={percent} sx={{ height: 4 }} />
      </Box>
    </TableCell>
  );
}

export default function UsageQuotasManager() {
  const { data, isLoading, error } = useUsageQuotasData();
  const quotas: PlanQuota[] = data?.quotas ?? [];

  // INV-TRUTH-003: `plan_quotas` is written here and read back only by this
  // console's own display feed (lib/api/platform/dashboard.ts). Enforcement
  // resolves elsewhere and never consults it: checkQuotaAvailable ->
  // resolveQuotaFallback (entitlements-quota-limit.helper.ts) and the
  // transactional assertTenantSeatAvailable (tenant-seat-quota.helper.ts) both
  // read the TENANT ROW's max_students / max_staff columns. Editing a tier cap
  // here therefore changes nothing about who gets blocked.
  const breachCount = data?.usage.length ?? 0;
  // INV-TRUTH-004: the source cap is preserved before counter rows are grouped
  // by tenant; a capped feed makes this unique-tenant count a lower bound.
  const breachCountLabel = data?.breachFeedCapped ? `${breachCount}+` : breachCount;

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
        <Box>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Usage Quotas</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Recorded plan limits and the live tenant usage feed
            </Box>
          </div>
        </Box>

        <Alert variant="destructive" data-testid="plan-quotas-not-applied">
          <AlertDescription>
            Reference only — editing and saving are unavailable because these
            per-tier values are not connected to enforcement. Enforcement reads each
            tenant&apos;s own max_students / max_staff columns, so raising or
            lowering a stored tier value would not change which tenant is blocked
            from adding a student or staff member. Change the tenant record to
            change what is enforced.
          </AlertDescription>
        </Alert>
        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Tenants Over Quota</CardTitle>
              <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{breachCountLabel}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{`Current breach feed; capped at ${QUOTA_BREACH_RESULT_CAP}`}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Plan Tiers</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{quotas.length}</Box>
            </CardContent>
          </Card>
        </Box>

        <Tabs defaultValue="quotas" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TabsList>
            <TabsTrigger value="quotas">Plan Quotas</TabsTrigger>
            <TabsTrigger value="usage">Tenant Usage</TabsTrigger>
          </TabsList>

          {/* Plan Quotas */}
          <TabsContent value="quotas">
            <Card>
              <CardHeader>
                <CardTitle>Recorded Quota References by Plan</CardTitle>
                <CardDescription>Read-only; -1 denotes unlimited in the stored reference</CardDescription>
              </CardHeader>
              <CardContent>
                {quotas.length === 0 ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                    <Box component="p" sx={{ color: 'text.secondary' }}>No plan quotas configured</Box>
                  </Box>
                ) : <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Plan</TableHead>
                      <TableHead>Max Students</TableHead>
                      <TableHead>Max Staff</TableHead>
                      <TableHead>Storage (GB)</TableHead>
                      <TableHead>SMS/Month</TableHead>
                      <TableHead>API Calls/Day</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {quotas.map((quota) => (
                      <TableRow key={quota.plan_tier}>
                        <TableCell sx={{ fontWeight: 500, textTransform: 'capitalize' }}>
                          <Badge variant="outline">{quota.plan_tier}</Badge>
                        </TableCell>
                        <TableCell>
                          {quota.max_students === -1 ? "∞" : quota.max_students}
                        </TableCell>
                        <TableCell>
                          {quota.max_staff === -1 ? "∞" : quota.max_staff}
                        </TableCell>
                        <TableCell>
                          {quota.max_storage_gb === -1 ? "∞" : quota.max_storage_gb}
                        </TableCell>
                        <TableCell>
                          {quota.max_sms_monthly === -1 ? "∞" : quota.max_sms_monthly}
                        </TableCell>
                        <TableCell>
                          {quota.max_api_calls_daily === -1 ? "∞" : quota.max_api_calls_daily}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tenant Usage */}
          <TabsContent value="usage">
            <Card>
              <CardHeader>
                <CardTitle>Tenant Usage</CardTitle>
                <CardDescription>Current resource consumption</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tenant</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Students</TableHead>
                      <TableHead>Staff</TableHead>
                      <TableHead>Storage</TableHead>
                      <TableHead>SMS</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.usage.map((tenant) => {
                      return (
                        <TableRow key={tenant.tenant_id}>
                          <TableCell sx={{ fontWeight: 500 }}>{tenant.tenant_name}</TableCell>
                          <TableCell>
                            <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>{tenant.plan_tier}</Badge>
                          </TableCell>
                          <UsageCell used={tenant.students_used} limit={tenant.students_limit} />
                          <UsageCell used={tenant.staff_used} limit={tenant.staff_limit} />
                          <UsageCell used={tenant.storage_used_gb} limit={tenant.storage_limit_gb} unit="GB" fractionDigits={1} />
                          <UsageCell used={tenant.sms_used} limit={tenant.sms_limit} />
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
}
