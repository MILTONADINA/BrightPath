import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Activity, Users, MessageSquare, Phone, Database, TrendingUp } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { UsageMetricsCard } from "./usage/UsageMetricsCard";
import { UsageHistoryChart } from "./usage/UsageHistoryChart";
import { UsageAlertsCard } from "./usage/UsageAlertsCard";
import { PageHeader } from "@/components/shared/PageHeader";
import { UsageSnapshot } from "@/types/common";

export function UsageMonitoringTab() {
  const { profile } = useAuth();
  
  const { data: tenantUsage, isLoading } = useQuery({
    queryKey: ["tenant-usage-overview"],
    queryFn: async () => {
      // Get latest snapshots for all tenants
      const { data, error } = await supabase
        .from("usage_snapshots_daily")
        .select(`
          *,
          tenants (
            name
          )
        `)
        .order("snapshot_date", { ascending: false });

      if (error) throw error;

      // Group by tenant and get latest
      const tenantMap = new Map<string, typeof data[0]>();
      data?.forEach((snapshot) => {
        if (!tenantMap.has(snapshot.tenant_id)) {
          tenantMap.set(snapshot.tenant_id, snapshot);
        }
      });

      return Array.from(tenantMap.values());
    },
  });

  if (isLoading) {
    return <div className="animate-pulse space-y-4">
      <div className="h-32 bg-muted rounded-lg" />
      <div className="h-32 bg-muted rounded-lg" />
    </div>;
  }

  const totalStats = tenantUsage?.reduce(
    (acc, t) => ({
      seats: acc.seats + (t.seats_used || 0),
      staff: acc.staff + (('staff_count' in t ? t.staff_count : 0) as number),
      sms: acc.sms + (t.sms_sent || 0),
      whatsapp: acc.whatsapp + (t.whatsapp_sent || 0),
    }),
    { seats: 0, staff: 0, sms: 0, whatsapp: 0 }
  );

  if (!profile?.tenant_id) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        No organization found
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usage Monitoring"
        description="Track your organization's usage against plan limits"
      />

      {/* Enhanced Metrics */}
      <div className="grid gap-6 md:grid-cols-2">
        <UsageMetricsCard organizationId={profile.tenant_id} />
        <UsageAlertsCard organizationId={profile.tenant_id} />
      </div>

      <UsageHistoryChart organizationId={profile.tenant_id} />

      {/* Overview Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Seats</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStats?.seats || 0}</div>
            <p className="text-xs text-muted-foreground">Active students</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Staff Count</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStats?.staff || 0}</div>
            <p className="text-xs text-muted-foreground">Active staff</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SMS Sent Today</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStats?.sms || 0}</div>
            <p className="text-xs text-muted-foreground">Messages delivered</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">WhatsApp Sent</CardTitle>
            <Phone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStats?.whatsapp || 0}</div>
            <p className="text-xs text-muted-foreground">Messages today</p>
          </CardContent>
        </Card>
      </div>

      {/* Per-Tenant Usage */}
      <Card>
        <CardHeader>
          <CardTitle>Tenant Usage Details</CardTitle>
          <CardDescription>Real-time usage across all tenants</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {tenantUsage?.map((tenant) => (
              <div key={tenant.tenant_id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-medium">{tenant.tenants?.name || 'Unknown Tenant'}</div>
                  <div className="text-sm text-muted-foreground">
                    Last updated: {new Date(tenant.snapshot_date).toLocaleDateString()}
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-4">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span>Seats</span>
                      <span className="font-medium">{tenant.seats_used}</span>
                    </div>
                    <Progress value={(tenant.seats_used / 1000) * 100} className="h-2" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span>Staff</span>
                      <span className="font-medium">{('staff_count' in tenant ? tenant.staff_count : 0) as number}</span>
                    </div>
                    <Progress value={(('staff_count' in tenant ? tenant.staff_count : 0) as number / 100) * 100} className="h-2" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span>SMS</span>
                      <span className="font-medium">{tenant.sms_sent}</span>
                    </div>
                    <Progress value={(tenant.sms_sent / 1000) * 100} className="h-2" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span>WhatsApp</span>
                      <span className="font-medium">{tenant.whatsapp_sent}</span>
                    </div>
                    <Progress value={(tenant.whatsapp_sent / 1000) * 100} className="h-2" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
