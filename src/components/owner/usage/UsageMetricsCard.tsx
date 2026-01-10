import { useQuery } from "@tanstack/react-query";
import PeopleIcon from "@mui/icons-material/People";
import StorageIcon from "@mui/icons-material/Storage";
import TimelineIcon from "@mui/icons-material/Timeline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getUsageSummary } from "@/lib/features/usageTracking";
import { getPlanLimit, type PlanCode } from "@/lib/features/planMatrix";

// Constants
const QUERY_STALE_TIME = 5 * 60 * 1000; // 5 minutes

type UsageMetric = {
  label: string;
  current: number;
  limit: number | null;
  unit: string;
  icon: React.ComponentType<{ className?: string }>;
};

export function UsageMetricsCard({ organizationId }: { organizationId: string }) {
  const { profile } = useAuth();

  // Get tenant's plan code
  const { data: tenantPlan } = useQuery({
    queryKey: ["tenant-plan", profile?.tenant_id],
    queryFn: async (): Promise<PlanCode | null> => {
      if (!profile?.tenant_id) return null;

      const { data: subscription } = await supabase
        .from("tenant_subscription")
        .select(`
          plan_id,
          plan_catalog!inner(
            tier_name
          )
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active")
        .maybeSingle();

      if (!subscription) return null;

      const tierName = (subscription.plan_catalog as { tier_name?: string } | null)?.tier_name;

      // Map tier_name to PlanCode format (e.g., "free" -> "standalone-free")
      // This is a simplified mapping - adjust based on actual tier names in your database
      if (!tierName) return null;

      // Try to match as-is first (in case it's already in PlanCode format)
      const directMatch = tierName as PlanCode;
      if (["standalone-free", "standalone-basic", "standalone-pro", "standalone-enterprise", "group-core", "group-standard", "group-enterprise"].includes(directMatch)) {
        return directMatch;
      }

      // Map common tier names to PlanCode format
      const tierMapping: Record<string, PlanCode> = {
        "free": "standalone-free",
        "basic": "standalone-basic",
        "standard": "standalone-basic",
        "pro": "standalone-pro",
        "professional": "standalone-pro",
        "enterprise": "standalone-enterprise",
        "starter": "group-core",
        "growth": "group-standard",
      };

      return tierMapping[tierName.toLowerCase()] || "standalone-free";
    },
    enabled: !!profile?.tenant_id,
    staleTime: QUERY_STALE_TIME,
  });

  // Get real usage metrics
  const { data: metrics, isLoading, isError, error } = useQuery({
    queryKey: ["usage-metrics", organizationId, profile?.tenant_id, tenantPlan],
    queryFn: async (): Promise<UsageMetric[]> => {
      if (!profile?.tenant_id || !tenantPlan) return [];

      // Get usage summary from database
      const usageSummary = await getUsageSummary(profile.tenant_id, tenantPlan);

      // Get current counts for students and staff
      const { count: studentsCount } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active");

      const { count: staffCount } = await supabase
        .from("staff")
        .select("*", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active");

      // Get storage usage (from storage buckets or usage snapshots)
      const { data: latestSnapshot } = await supabase
        .from("usage_snapshots_daily")
        .select("storage_used_mb")
        .eq("tenant_id", profile.tenant_id)
        .order("snapshot_date", { ascending: false })
        .limit(1)
        .maybeSingle();

      const storageUsedMb = (latestSnapshot as { storage_used_mb?: number } | null)?.storage_used_mb || 0;
      const storageUsed = storageUsedMb / 1024;
      const storageLimit = getPlanLimit(tenantPlan, "storage_gb");

      // Get student and staff limits
      const studentLimit = getPlanLimit(tenantPlan, "max_students");
      const staffLimit = getPlanLimit(tenantPlan, "max_staff");

      // Get transaction count (from usage counters)
      const transactionUsage = usageSummary.find(u => u.featureKey === "monthly_transactions") || {
        current: 0,
        limit: null,
        percentUsed: 0,
      };

      return [
        {
          label: "Active Students",
          current: studentsCount || 0,
          limit: studentLimit?.value || null,
          unit: "students",
          icon: PeopleIcon,
        },
        {
          label: "Staff Members",
          current: staffCount || 0,
          limit: staffLimit?.value || null,
          unit: "staff",
          icon: PeopleIcon,
        },
        {
          label: "Storage Used",
          current: storageUsed,
          limit: storageLimit?.value || null,
          unit: "GB",
          icon: StorageIcon,
        },
        {
          label: "Monthly Transactions",
          current: transactionUsage.current,
          limit: transactionUsage.limit,
          unit: "transactions",
          icon: TimelineIcon,
        },
      ];
    },
    enabled: !!profile?.tenant_id && !!tenantPlan,
    staleTime: QUERY_STALE_TIME,
    retry: 2,
  });

  type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

  const getUsageStatus = (current: number, limit: number | null): { color: BadgeVariant; status: string } => {
    if (!limit) return { color: "default", status: "Unlimited" };
    const percentage = (current / limit) * 100;
    if (percentage >= 90) return { color: "destructive", status: "Critical" };
    if (percentage >= 75) return { color: "secondary", status: "Warning" };
    return { color: "default", status: "Normal" };
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Usage Metrics</CardTitle>
          <CardDescription>Current usage against plan limits</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-2 w-full" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Usage Metrics</CardTitle>
          <CardDescription>Current usage against plan limits</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <ErrorOutlineIcon className="h-4 w-4" />
            <AlertDescription>
              Failed to load usage metrics: {error instanceof Error ? error.message : "Unknown error"}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (!metrics || metrics.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Usage Metrics</CardTitle>
          <CardDescription>Current usage against plan limits</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No usage data available</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage Metrics</CardTitle>
        <CardDescription>Current usage against plan limits</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {metrics.map((metric) => {
          const percentage = metric.limit ? (metric.current / metric.limit) * 100 : 0;
          const status = getUsageStatus(metric.current, metric.limit);
          const Icon = metric.icon;

          return (
            <div key={metric.label} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{metric.label}</span>
                </div>
                <Badge variant={status.color}>{status.status}</Badge>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    {metric.current} / {metric.limit !== null ? metric.limit : "∞"} {metric.unit}
                  </span>
                  {metric.limit !== null && (
                    <span className="font-medium">{percentage.toFixed(0)}%</span>
                  )}
                </div>
                {metric.limit !== null && (
                  <Progress value={percentage} className="h-2" />
                )}
              </div>

              {metric.limit !== null && percentage >= 75 && (
                <p className="text-xs text-muted-foreground">
                  {percentage >= 90
                    ? "⚠️ Approaching limit - consider upgrading"
                    : "Approaching usage limit"}
                </p>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
