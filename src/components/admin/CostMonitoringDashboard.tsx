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
import { useAuth } from "@/contexts/AuthContext";
import { fetchCostMetrics, type CostMetricsData } from "@/lib/api/admin";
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
import { Box } from "@mui/material";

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
      const data = await fetchCostMetrics();
      return data as CostMetrics;
    },
    enabled: !!profile?.tenant_id,
    refetchInterval: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Skeleton sx={{ height: 128, width: '100%' }} />
        <Skeleton sx={{ height: 128, width: '100%' }} />
        <Skeleton sx={{ height: 128, width: '100%' }} />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <WarningIcon sx={{ height: 16, width: 16 }} />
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Cost Monitoring</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Track Supabase usage and estimated monthly costs
        </Box>
      </div>

      {/* Total Cost */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AttachMoneyIcon sx={{ height: 20, width: 20 }} />
            Estimated Monthly Cost
          </CardTitle>
          <CardDescription>Based on current usage patterns</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '2.25rem', fontWeight: 700 }}>
            ${metrics.estimatedMonthlyCost.toFixed(2)}
          </Box>
          <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Database:</span>
              <span>${metrics.costBreakdown.database.toFixed(2)}</span>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Storage:</span>
              <span>${metrics.costBreakdown.storage.toFixed(2)}</span>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>API Requests:</span>
              <span>${metrics.costBreakdown.api.toFixed(2)}</span>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Realtime:</span>
              <span>${metrics.costBreakdown.realtime.toFixed(2)}</span>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* API Requests */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BoltIcon sx={{ height: 20, width: 20 }} />
            API Requests
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <span>Current (this month):</span>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>
                {metrics.apiRequests.current.toLocaleString()}
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <span>Estimated (month end):</span>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>
                {metrics.apiRequests.estimated.toLocaleString()}
              </Box>
            </Box>
            {metrics.apiRequests.limit && (
              <>
                <Progress
                  value={getUsagePercent(
                    metrics.apiRequests.estimated,
                    metrics.apiRequests.limit
                  )}
                  sx={{ mt: 1 }}
                />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'text.secondary' }}>
                  <span>
                    Limit: {metrics.apiRequests.limit.toLocaleString()}
                  </span>
                  {isOverLimit(
                    metrics.apiRequests.estimated,
                    metrics.apiRequests.limit
                  ) && <Badge variant="destructive">Over Limit</Badge>}
                </Box>
              </>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Database Size */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <StorageIcon sx={{ height: 20, width: 20 }} />
            Database Size
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <span>Current:</span>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>
                {metrics.databaseSize.current.toFixed(2)} MB
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <span>Estimated:</span>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>
                {metrics.databaseSize.estimated.toFixed(2)} MB
              </Box>
            </Box>
            {metrics.databaseSize.limit && (
              <>
                <Progress
                  value={getUsagePercent(
                    metrics.databaseSize.estimated,
                    metrics.databaseSize.limit
                  )}
                  sx={{ mt: 1 }}
                />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'text.secondary' }}>
                  <span>
                    Limit: {(metrics.databaseSize.limit / 1024).toFixed(2)} GB
                  </span>
                  {isOverLimit(
                    metrics.databaseSize.estimated,
                    metrics.databaseSize.limit
                  ) && <Badge variant="destructive">Over Limit</Badge>}
                </Box>
              </>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Storage */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <StorageIcon sx={{ height: 20, width: 20 }} />
            Storage
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <span>Current:</span>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>
                {metrics.storage.current.toFixed(2)} MB
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <span>Estimated:</span>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>
                {metrics.storage.estimated.toFixed(2)} MB
              </Box>
            </Box>
            {metrics.storage.limit && (
              <>
                <Progress
                  value={getUsagePercent(
                    metrics.storage.estimated,
                    metrics.storage.limit
                  )}
                  sx={{ mt: 1 }}
                />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'text.secondary' }}>
                  <span>
                    Limit: {(metrics.storage.limit / 1024).toFixed(2)} GB
                  </span>
                  {isOverLimit(
                    metrics.storage.estimated,
                    metrics.storage.limit
                  ) && <Badge variant="destructive">Over Limit</Badge>}
                </Box>
              </>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Realtime Connections */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TrendingUpIcon sx={{ height: 20, width: 20 }} />
            Realtime Connections
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <span>Current:</span>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>
                {metrics.realtimeConnections.current}
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <span>Estimated:</span>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>
                {metrics.realtimeConnections.estimated}
              </Box>
            </Box>
            {metrics.realtimeConnections.limit && (
              <>
                <Progress
                  value={getUsagePercent(
                    metrics.realtimeConnections.estimated,
                    metrics.realtimeConnections.limit
                  )}
                  sx={{ mt: 1 }}
                />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'text.secondary' }}>
                  <span>Limit: {metrics.realtimeConnections.limit}</span>
                  {isOverLimit(
                    metrics.realtimeConnections.estimated,
                    metrics.realtimeConnections.limit
                  ) && <Badge variant="destructive">Over Limit</Badge>}
                </Box>
              </>
            )}
          </Box>
        </CardContent>
      </Card>

      <Alert>
        <WarningIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          <strong>Note:</strong> These are estimates based on current usage
          patterns. Actual costs may vary. For accurate metrics, check your
          Supabase dashboard.
        </AlertDescription>
      </Alert>
    </Box>
  );
}
