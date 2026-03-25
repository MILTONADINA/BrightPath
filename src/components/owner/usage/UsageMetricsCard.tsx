import { useQuery } from "@tanstack/react-query";
import PeopleIcon from "@mui/icons-material/People";
import StorageIcon from "@mui/icons-material/Storage";
import TimelineIcon from "@mui/icons-material/Timeline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { useAuth } from "@/contexts/AuthContext";
import { fetchTenantPlanCode, fetchUsageMetrics, fetchLatestUsageSnapshot } from "@/lib/api/owner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getUsageSummary } from "@/lib/features/usageTracking";
import { getPlanLimit, type PlanCode } from "@/lib/features/planMatrix";
import { Box } from "@mui/material";

const QUERY_STALE_TIME = 5 * 60 * 1000;

type UsageMetric = {
  label: string;
  current: number;
  limit: number | null;
  unit: string;
  icon: React.ComponentType<{ className?: string }>;
};

export function UsageMetricsCard({ organizationId }: { organizationId: string }) {
  const { profile } = useAuth();

  const { data: tenantPlan } = useQuery({
    queryKey: ["tenant-plan", profile?.tenant_id],
    queryFn: async (): Promise<PlanCode | null> => {
      const code = await fetchTenantPlanCode();
      return code as PlanCode | null;
    },
    enabled: !!profile?.tenant_id,
    staleTime: QUERY_STALE_TIME,
  });

  const { data: metrics, isLoading, isError, error } = useQuery({
    queryKey: ["usage-metrics", organizationId, profile?.tenant_id, tenantPlan],
    queryFn: async (): Promise<UsageMetric[]> => {
      if (!profile?.tenant_id || !tenantPlan) return [];

      const usageSummary = await getUsageSummary(profile.tenant_id, tenantPlan);
      const usageMetricsData = await fetchUsageMetrics();
      const studentsCount = usageMetricsData.studentsCount;
      const staffCount = usageMetricsData.staffCount;

      const usageSnapshot = await fetchLatestUsageSnapshot();
      const storageUsed = usageSnapshot.storage_gb;
      const storageLimit = getPlanLimit(tenantPlan, "storage_gb");
      const studentLimit = getPlanLimit(tenantPlan, "max_students");
      const staffLimit = getPlanLimit(tenantPlan, "max_staff");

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
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {[...Array(4)].map((_, i) => (
            <Box key={i} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Skeleton sx={{ height: 16, width: 128 }} />
              <Skeleton sx={{ height: 8, width: '100%' }} />
            </Box>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Usage Metrics</CardTitle>
          <CardDescription>Current usage against plan limits</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <ErrorOutlineIcon sx={{ height: 16, width: 16 }} />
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
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No usage data available</Box>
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

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {metrics.map((metric) => {
          const percentage = metric.limit ? (metric.current / metric.limit) * 100 : 0;
          const status = getUsageStatus(metric.current, metric.limit);
          const Icon = metric.icon;

          return (
            <Box key={metric.label} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Icon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <Box component="span" sx={{ fontWeight: 500 }}>{metric.label}</Box>
                </Box>
                <Badge variant={status.color}>{status.status}</Badge>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                  <Box component="span" sx={{ color: 'text.secondary' }}>
                    {metric.current} / {metric.limit !== null ? metric.limit : "inf"} {metric.unit}
                  </Box>
                  {metric.limit !== null && (
                    <Box component="span" sx={{ fontWeight: 500 }}>{percentage.toFixed(0)}%</Box>
                  )}
                </Box>
                {metric.limit !== null && (
                  <Progress value={percentage} sx={{ height: 8 }} />
                )}
              </Box>

              {metric.limit !== null && percentage >= 75 && (
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {percentage >= 90
                    ? "Approaching limit - consider upgrading"
                    : "Approaching usage limit"}
                </Box>
              )}
            </Box>
          );
        })}
      </CardContent>
    </Card>
  );
}
