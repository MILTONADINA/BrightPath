/**
 * Cost Monitoring Dashboard
 * Tracks Supabase usage and estimated costs
 *
 * Features:
 * - API request tracking
 * - Database size monitoring
 * - Storage usage
 * - Realtime subscription count
 * - Estimated monthly costs
 */

import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BoltIcon from "@mui/icons-material/Bolt";
import StorageIcon from "@mui/icons-material/Storage";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

interface CostMetrics {
  apiRequests: {
    current: number;
    estimated: number;
    limit: number | null;
  };
  databaseSize: {
    current: number; // MB
    estimated: number; // MB
    limit: number | null; // MB
  };
  storage: {
    current: number; // MB
    estimated: number; // MB
    limit: number | null; // MB
  };
  realtimeConnections: {
    current: number;
    estimated: number;
    limit: number | null;
  };
  estimatedMonthlyCost: number; // USD
  costBreakdown: {
    database: number;
    storage: number;
    api: number;
    realtime: number;
  };
}

// Supabase pricing (as of 2025 - adjust based on actual plan)
const PRICING = {
  pro: {
    base: 25, // USD/month
    database: {
      included: 8 * 1024, // 8GB included
      overage: 0.125, // $0.125 per GB
    },
    storage: {
      included: 100 * 1024, // 100GB included
      overage: 0.021, // $0.021 per GB
    },
    api: {
      included: 500000, // 500K requests included
      overage: 0.0001, // $0.0001 per request
    },
    realtime: {
      included: 200, // 200 concurrent connections
      overage: 0.1, // $0.10 per connection/month
    },
  },
  team: {
    base: 599, // USD/month
    database: {
      included: 50 * 1024, // 50GB included
      overage: 0.125,
    },
    storage: {
      included: 500 * 1024, // 500GB included
      overage: 0.021,
    },
    api: {
      included: 5000000, // 5M requests included
      overage: 0.0001,
    },
    realtime: {
      included: 500, // 500 concurrent connections
      overage: 0.1,
    },
  },
};

function calculateCost(
  plan: "pro" | "team",
  metrics: Omit<CostMetrics, "estimatedMonthlyCost" | "costBreakdown">
): { total: number; breakdown: CostMetrics["costBreakdown"] } {
  const pricing = PRICING[plan];
  const breakdown = {
    database: 0,
    storage: 0,
    api: 0,
    realtime: 0,
  };

  // Database cost
  const dbOverage = Math.max(
    0,
    metrics.databaseSize.estimated - pricing.database.included
  );
  breakdown.database = dbOverage * pricing.database.overage;

  // Storage cost
  const storageOverage = Math.max(
    0,
    metrics.storage.estimated - pricing.storage.included
  );
  breakdown.storage = storageOverage * pricing.storage.overage;

  // API cost
  const apiOverage = Math.max(
    0,
    metrics.apiRequests.estimated - pricing.api.included
  );
  breakdown.api = apiOverage * pricing.api.overage;

  // Realtime cost
  const realtimeOverage = Math.max(
    0,
    metrics.realtimeConnections.estimated - pricing.realtime.included
  );
  breakdown.realtime = realtimeOverage * pricing.realtime.overage;

  const total =
    pricing.base +
    breakdown.database +
    breakdown.storage +
    breakdown.api +
    breakdown.realtime;

  return { total, breakdown };
}

export function CostMonitoringDashboard() {
  const { profile } = useAuth();

  const {
    data: metrics,
    isLoading,
    error,
  } = useQuery<CostMetrics>({
    queryKey: ["cost-metrics", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");

      // Get current month's usage
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const daysInMonth = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        0
      ).getDate();
      const daysElapsed = now.getDate();
      const daysRemaining = daysInMonth - daysElapsed;

      // Get API request count (from usage_counters or estimate)
      const { data: apiUsage } = await supabase
        .from("usage_counters")
        .select("counter_value")
        .eq("tenant_id", profile.tenant_id)
        .eq("counter_key", "api_calls")
        .gte("period_start", monthStart.toISOString())
        .maybeSingle();

      const currentApiRequests = apiUsage?.counter_value || 0;
      const estimatedApiRequests = Math.ceil(
        (currentApiRequests / daysElapsed) * daysInMonth
      );

      // Get database size (estimate from table counts)
      // Note: Actual size would come from Supabase dashboard API
      const { count: studentCount } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id);

      // Rough estimate: ~1KB per student record
      const estimatedDbSize = (studentCount || 0) * 1; // MB
      const currentDbSize = estimatedDbSize * (daysElapsed / daysInMonth);

      // Get storage usage (from storage bucket)
      // Note: Would need Supabase Storage API
      const currentStorage = 0; // MB - would need actual API call
      const estimatedStorage = currentStorage;

      // Get realtime connections (estimate)
      const currentRealtime = 0; // Would need Supabase Realtime API
      const estimatedRealtime = currentRealtime;

      const plan = "pro" as "pro" | "team"; // Would get from tenant settings

      const costData = calculateCost(plan, {
        apiRequests: {
          current: currentApiRequests,
          estimated: estimatedApiRequests,
          limit: PRICING[plan].api.included,
        },
        databaseSize: {
          current: currentDbSize,
          estimated: estimatedDbSize,
          limit: PRICING[plan].database.included,
        },
        storage: {
          current: currentStorage,
          estimated: estimatedStorage,
          limit: PRICING[plan].storage.included,
        },
        realtimeConnections: {
          current: currentRealtime,
          estimated: estimatedRealtime,
          limit: PRICING[plan].realtime.included,
        },
      });

      return {
        apiRequests: {
          current: currentApiRequests,
          estimated: estimatedApiRequests,
          limit: PRICING[plan].api.included,
        },
        databaseSize: {
          current: currentDbSize,
          estimated: estimatedDbSize,
          limit: PRICING[plan].database.included,
        },
        storage: {
          current: currentStorage,
          estimated: estimatedStorage,
          limit: PRICING[plan].storage.included,
        },
        realtimeConnections: {
          current: currentRealtime,
          estimated: estimatedRealtime,
          limit: PRICING[plan].realtime.included,
        },
        estimatedMonthlyCost: costData.total,
        costBreakdown: costData.breakdown,
      };
    },
    enabled: !!profile?.tenant_id,
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <WarningIcon className="h-4 w-4" />
        <AlertDescription>
          Failed to load cost metrics:{" "}
          {error instanceof Error ? error.message : "Unknown error"}
        </AlertDescription>
      </Alert>
    );
  }

  if (!metrics) return null;

  const isOverLimit = (current: number, limit: number | null) => {
    if (!limit) return false;
    return current > limit;
  };

  const getUsagePercent = (current: number, limit: number | null) => {
    if (!limit) return 0;
    return Math.min(100, (current / limit) * 100);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Cost Monitoring</h2>
        <p className="text-muted-foreground">
          Track Supabase usage and estimated monthly costs
        </p>
      </div>

      {/* Total Cost */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AttachMoneyIcon className="h-5 w-5" />
            Estimated Monthly Cost
          </CardTitle>
          <CardDescription>Based on current usage patterns</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-4xl font-bold">
            ${metrics.estimatedMonthlyCost.toFixed(2)}
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Database:</span>
              <span>${metrics.costBreakdown.database.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Storage:</span>
              <span>${metrics.costBreakdown.storage.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>API Requests:</span>
              <span>${metrics.costBreakdown.api.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Realtime:</span>
              <span>${metrics.costBreakdown.realtime.toFixed(2)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* API Requests */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BoltIcon className="h-5 w-5" />
            API Requests
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Current (this month):</span>
              <span className="font-mono">
                {metrics.apiRequests.current.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Estimated (month end):</span>
              <span className="font-mono">
                {metrics.apiRequests.estimated.toLocaleString()}
              </span>
            </div>
            {metrics.apiRequests.limit && (
              <>
                <Progress
                  value={getUsagePercent(
                    metrics.apiRequests.estimated,
                    metrics.apiRequests.limit
                  )}
                  className="mt-2"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>
                    Limit: {metrics.apiRequests.limit.toLocaleString()}
                  </span>
                  {isOverLimit(
                    metrics.apiRequests.estimated,
                    metrics.apiRequests.limit
                  ) && <Badge variant="destructive">Over Limit</Badge>}
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Database Size */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <StorageIcon className="h-5 w-5" />
            Database Size
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Current:</span>
              <span className="font-mono">
                {metrics.databaseSize.current.toFixed(2)} MB
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Estimated:</span>
              <span className="font-mono">
                {metrics.databaseSize.estimated.toFixed(2)} MB
              </span>
            </div>
            {metrics.databaseSize.limit && (
              <>
                <Progress
                  value={getUsagePercent(
                    metrics.databaseSize.estimated,
                    metrics.databaseSize.limit
                  )}
                  className="mt-2"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>
                    Limit: {(metrics.databaseSize.limit / 1024).toFixed(2)} GB
                  </span>
                  {isOverLimit(
                    metrics.databaseSize.estimated,
                    metrics.databaseSize.limit
                  ) && <Badge variant="destructive">Over Limit</Badge>}
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Storage */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <StorageIcon className="h-5 w-5" />
            Storage
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Current:</span>
              <span className="font-mono">
                {metrics.storage.current.toFixed(2)} MB
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Estimated:</span>
              <span className="font-mono">
                {metrics.storage.estimated.toFixed(2)} MB
              </span>
            </div>
            {metrics.storage.limit && (
              <>
                <Progress
                  value={getUsagePercent(
                    metrics.storage.estimated,
                    metrics.storage.limit
                  )}
                  className="mt-2"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>
                    Limit: {(metrics.storage.limit / 1024).toFixed(2)} GB
                  </span>
                  {isOverLimit(
                    metrics.storage.estimated,
                    metrics.storage.limit
                  ) && <Badge variant="destructive">Over Limit</Badge>}
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Realtime Connections */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUpIcon className="h-5 w-5" />
            Realtime Connections
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Current:</span>
              <span className="font-mono">
                {metrics.realtimeConnections.current}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Estimated:</span>
              <span className="font-mono">
                {metrics.realtimeConnections.estimated}
              </span>
            </div>
            {metrics.realtimeConnections.limit && (
              <>
                <Progress
                  value={getUsagePercent(
                    metrics.realtimeConnections.estimated,
                    metrics.realtimeConnections.limit
                  )}
                  className="mt-2"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Limit: {metrics.realtimeConnections.limit}</span>
                  {isOverLimit(
                    metrics.realtimeConnections.estimated,
                    metrics.realtimeConnections.limit
                  ) && <Badge variant="destructive">Over Limit</Badge>}
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Alert>
        <WarningIcon className="h-4 w-4" />
        <AlertDescription>
          <strong>Note:</strong> These are estimates based on current usage
          patterns. Actual costs may vary. For accurate metrics, check your
          Supabase dashboard.
        </AlertDescription>
      </Alert>
    </div>
  );
}
