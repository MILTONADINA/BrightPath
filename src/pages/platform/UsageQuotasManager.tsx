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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Usage Quotas</h1>
            <p className="text-muted-foreground">
              Set and monitor resource limits per plan
            </p>
          </div>
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : null}
            Save Quotas
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Tenants</CardTitle>
              <PeopleIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data?.usage.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Near Limit</CardTitle>
              <WarningIcon className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{tenantsNearLimit}</div>
              <p className="text-xs text-muted-foreground">&gt;80% usage</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Plan Tiers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{quotas.length}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="quotas" className="space-y-4">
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
                        <TableCell className="font-medium capitalize">
                          <Badge variant="outline">{quota.plan_tier}</Badge>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={quota.max_students}
                            onChange={(e) => updateQuota(quota.plan_tier, "max_students", parseInt(e.target.value) || 0)}
                            className="w-24"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={quota.max_staff}
                            onChange={(e) => updateQuota(quota.plan_tier, "max_staff", parseInt(e.target.value) || 0)}
                            className="w-24"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={quota.max_storage_gb}
                            onChange={(e) => updateQuota(quota.plan_tier, "max_storage_gb", parseInt(e.target.value) || 0)}
                            className="w-24"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={quota.max_sms_monthly}
                            onChange={(e) => updateQuota(quota.plan_tier, "max_sms_monthly", parseInt(e.target.value) || 0)}
                            className="w-24"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={quota.max_api_calls_daily}
                            onChange={(e) => updateQuota(quota.plan_tier, "max_api_calls_daily", parseInt(e.target.value) || 0)}
                            className="w-28"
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
                          <TableCell className="font-medium">{tenant.tenant_name}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="capitalize">{tenant.plan_tier}</Badge>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="flex justify-between text-xs">
                                <span className={getUsageColor(studentPercent)}>
                                  {tenant.students_used}/{tenant.students_limit === -1 ? "∞" : tenant.students_limit}
                                </span>
                              </div>
                              <Progress value={studentPercent} className="h-1" />
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <span className={`text-xs ${getUsageColor(staffPercent)}`}>
                                {tenant.staff_used}/{tenant.staff_limit === -1 ? "∞" : tenant.staff_limit}
                              </span>
                              <Progress value={staffPercent} className="h-1" />
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <span className={`text-xs ${getUsageColor(storagePercent)}`}>
                                {tenant.storage_used_gb.toFixed(1)}/{tenant.storage_limit_gb}GB
                              </span>
                              <Progress value={storagePercent} className="h-1" />
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <span className={`text-xs ${getUsageColor(smsPercent)}`}>
                                {tenant.sms_used}/{tenant.sms_limit}
                              </span>
                              <Progress value={smsPercent} className="h-1" />
                            </div>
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
      </div>
    </DashboardLayout>
  );
}
