/**
 * Usage Quotas Manager
 * Platform Admin - Set and monitor storage, SMS, student limits per plan
 */

import { useState, useEffect } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import StorageIcon from "@mui/icons-material/Storage";
import SmsIcon from "@mui/icons-material/Sms";
import PeopleIcon from "@mui/icons-material/People";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  useUsageQuotasData,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import type { PlanQuota } from "@/lib/api/platform";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const DEFAULT_QUOTAS: PlanQuota[] = [
  { plan_tier: "starter", max_students: 100, max_staff: 10, max_storage_gb: 5, max_sms_monthly: 500, max_api_calls_daily: 1000 },
  { plan_tier: "basic", max_students: 500, max_staff: 50, max_storage_gb: 25, max_sms_monthly: 2000, max_api_calls_daily: 5000 },
  { plan_tier: "professional", max_students: 2000, max_staff: 200, max_storage_gb: 100, max_sms_monthly: 10000, max_api_calls_daily: 20000 },
  { plan_tier: "enterprise", max_students: -1, max_staff: -1, max_storage_gb: 500, max_sms_monthly: 50000, max_api_calls_daily: 100000 },
];

export default function UsageQuotasManager() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();
  const [quotas, setQuotas] = useState<PlanQuota[]>(DEFAULT_QUOTAS);

  // Use hooks instead of inline Supabase calls
  const { data, isLoading, error } = useUsageQuotasData();
  const saveMutation = useSavePlatformSettingsValue();

  useEffect(() => {
    if (data?.quotas) {
      setQuotas(data.quotas);
    }
  }, [data]);

  const handleSaveQuotas = () => {
    saveMutation.mutate({ key: "plan_quotas", value: quotas }, {
      onSuccess: () => toast({ title: "Quotas saved" }),
    });
  };

  const updateQuota = (tier: string, field: keyof PlanQuota, value: number) => {
    setQuotas(quotas.map(q => q.plan_tier === tier ? { ...q, [field]: value } : q));
  };

  const getUsagePercent = (used: number, limit: number) => {
    if (limit === -1) return 0; // Unlimited
    return Math.min(100, Math.round((used / limit) * 100));
  };

  const getUsageColor = (percent: number) => {
    if (percent >= 90) return "text-red-600";
    if (percent >= 70) return "text-yellow-600";
    return "text-green-600";
  };

  const tenantsNearLimit = data?.usage.filter(t => {
    const studentPercent = getUsagePercent(t.students_used, t.students_limit);
    const storagePercent = getUsagePercent(t.storage_used_gb, t.storage_limit_gb);
    return studentPercent >= 80 || storagePercent >= 80;
  }).length || 0;

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Usage Quotas</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Set and monitor resource limits per plan
            </Box>
          </div>
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
            Save Quotas
          </Button>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Tenants</CardTitle>
              <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data?.usage.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Near Limit</CardTitle>
              <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{tenantsNearLimit}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>&gt;80% usage</Box>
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
                <CardTitle>Quota Limits by Plan</CardTitle>
                <CardDescription>Set -1 for unlimited</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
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
                          <Input
                            type="number"
                            value={quota.max_students}
                            onChange={(e) => updateQuota(quota.plan_tier, "max_students", parseInt(e.target.value) || 0)}
                            sx={{ width: 96 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={quota.max_staff}
                            onChange={(e) => updateQuota(quota.plan_tier, "max_staff", parseInt(e.target.value) || 0)}
                            sx={{ width: 96 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={quota.max_storage_gb}
                            onChange={(e) => updateQuota(quota.plan_tier, "max_storage_gb", parseInt(e.target.value) || 0)}
                            sx={{ width: 96 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={quota.max_sms_monthly}
                            onChange={(e) => updateQuota(quota.plan_tier, "max_sms_monthly", parseInt(e.target.value) || 0)}
                            sx={{ width: 96 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={quota.max_api_calls_daily}
                            onChange={(e) => updateQuota(quota.plan_tier, "max_api_calls_daily", parseInt(e.target.value) || 0)}
                            sx={{ width: 112 }}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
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
                      const studentPercent = getUsagePercent(tenant.students_used, tenant.students_limit);
                      const staffPercent = getUsagePercent(tenant.staff_used, tenant.staff_limit);
                      const storagePercent = getUsagePercent(tenant.storage_used_gb, tenant.storage_limit_gb);
                      const smsPercent = getUsagePercent(tenant.sms_used, tenant.sms_limit);

                      return (
                        <TableRow key={tenant.tenant_id}>
                          <TableCell sx={{ fontWeight: 500 }}>{tenant.tenant_name}</TableCell>
                          <TableCell>
                            <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>{tenant.plan_tier}</Badge>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                                <span className={getUsageColor(studentPercent)}>
                                  {tenant.students_used}/{tenant.students_limit === -1 ? "∞" : tenant.students_limit}
                                </span>
                              </Box>
                              <Progress value={studentPercent} sx={{ height: 4 }} />
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                              <span className={`text-xs ${getUsageColor(staffPercent)}`}>
                                {tenant.staff_used}/{tenant.staff_limit === -1 ? "∞" : tenant.staff_limit}
                              </span>
                              <Progress value={staffPercent} sx={{ height: 4 }} />
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                              <span className={`text-xs ${getUsageColor(storagePercent)}`}>
                                {tenant.storage_used_gb.toFixed(1)}/{tenant.storage_limit_gb}GB
                              </span>
                              <Progress value={storagePercent} sx={{ height: 4 }} />
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                              <span className={`text-xs ${getUsageColor(smsPercent)}`}>
                                {tenant.sms_used}/{tenant.sms_limit}
                              </span>
                              <Progress value={smsPercent} sx={{ height: 4 }} />
                            </Box>
                          </TableCell>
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
