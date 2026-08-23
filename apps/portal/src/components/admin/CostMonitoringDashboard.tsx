/**
 * Cost Monitoring Dashboard
 * Tracks Supabase usage and estimated costs
 */

import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BoltIcon from "@mui/icons-material/Bolt";
import StorageIcon from "@mui/icons-material/Storage";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { useAuth } from "@/contexts/AuthContext";
import { COST_METRICS_AVAILABLE, fetchCostMetrics } from "@/lib/api/admin";
import { EmptyState } from "@/components/states/EmptyState";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Box } from "@mui/material";
import { CostMetricCard } from "./CostMetricCard";
import { formatCurrency } from "@/lib/utils";

// Supabase publishes the infrastructure price book used below in USD. Keep
// that provider denomination explicit; these are not tenant-ledger amounts.
const SUPABASE_BILLING_CURRENCY = "USD" as const;

interface CostMetrics {
  apiRequests: { current: number; estimated: number; limit: number | null };
  databaseSize: { current: number; estimated: number; limit: number | null };
  storage: { current: number; estimated: number; limit: number | null };
  realtimeConnections: { current: number; estimated: number; limit: number | null };
  estimatedMonthlyCost: number;
  costBreakdown: { database: number; storage: number; api: number; realtime: number };
}

// Supabase pricing (as of 2025 - adjust based on actual plan)
const PRICING = {
  pro: {
    base: 25,
    database: { included: 8 * 1024, overage: 0.125 },
    storage: { included: 100 * 1024, overage: 0.021 },
    api: { included: 500000, overage: 0.0001 },
    realtime: { included: 200, overage: 0.1 },
  },
  team: {
    base: 599,
    database: { included: 50 * 1024, overage: 0.125 },
    storage: { included: 500 * 1024, overage: 0.021 },
    api: { included: 5000000, overage: 0.0001 },
    realtime: { included: 500, overage: 0.1 },
  },
};

function _calculateCost(
  plan: "pro" | "team",
  metrics: Omit<CostMetrics, "estimatedMonthlyCost" | "costBreakdown">
): { total: number; breakdown: CostMetrics["costBreakdown"] } {
  const pricing = PRICING[plan];
  const breakdown = { database: 0, storage: 0, api: 0, realtime: 0 };

  const dbOverage = Math.max(0, metrics.databaseSize.estimated - pricing.database.included);
  breakdown.database = dbOverage * pricing.database.overage;

  const storageOverage = Math.max(0, metrics.storage.estimated - pricing.storage.included);
  breakdown.storage = storageOverage * pricing.storage.overage;

  const apiOverage = Math.max(0, metrics.apiRequests.estimated - pricing.api.included);
  breakdown.api = apiOverage * pricing.api.overage;

  const realtimeOverage = Math.max(0, metrics.realtimeConnections.estimated - pricing.realtime.included);
  breakdown.realtime = realtimeOverage * pricing.realtime.overage;

  const total = pricing.base + breakdown.database + breakdown.storage + breakdown.api + breakdown.realtime;
  return { total, breakdown };
}

export function CostMonitoringDashboard() {
  const { profile } = useAuth();

  const { data: metrics, isLoading, error } = useQuery<CostMetrics>({
    queryKey: ["cost-metrics", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");
      const data = await fetchCostMetrics();
      return data as CostMetrics;
    },
    // The GET /admin/cost-metrics backend route is not built yet, so the query
    // stays disabled (COST_METRICS_AVAILABLE === false) to avoid a guaranteed
    // 404 and the destructive error alert below. Renders a "coming soon" state.
    enabled: COST_METRICS_AVAILABLE && !!profile?.tenant_id,
    refetchInterval: 5 * 60 * 1000,
  });

  if (!COST_METRICS_AVAILABLE) {
    return (
      <EmptyState
        icon={<ScheduleIcon sx={{ height: 40, width: 40 }} />}
        title="Cost monitoring coming soon"
        description="Per-tenant Supabase usage and estimated monthly cost tracking is not available yet. In the meantime, check the cost breakdown directly in your Supabase project dashboard."
      />
    );
  }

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
          Failed to load cost metrics: {error instanceof Error ? error.message : "Unknown error"}
        </AlertDescription>
      </Alert>
    );
  }

  if (!metrics) return null;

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
            {formatCurrency(metrics.estimatedMonthlyCost, SUPABASE_BILLING_CURRENCY)}
          </Box>
          <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Database:</span>
              <span>{formatCurrency(metrics.costBreakdown.database, SUPABASE_BILLING_CURRENCY)}</span>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Storage:</span>
              <span>{formatCurrency(metrics.costBreakdown.storage, SUPABASE_BILLING_CURRENCY)}</span>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>API Requests:</span>
              <span>{formatCurrency(metrics.costBreakdown.api, SUPABASE_BILLING_CURRENCY)}</span>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Realtime:</span>
              <span>{formatCurrency(metrics.costBreakdown.realtime, SUPABASE_BILLING_CURRENCY)}</span>
            </Box>
          </Box>
        </CardContent>
      </Card>

      <CostMetricCard
        title="API Requests"
        icon={BoltIcon}
        metrics={metrics.apiRequests}
        formatValue={(v) => `${v.toLocaleString()}`}
      />

      <CostMetricCard
        title="Database Size"
        icon={StorageIcon}
        metrics={metrics.databaseSize}
        formatValue={(v) => `${v.toFixed(2)} MB`}
        formatLimit={(l) => `${(l / 1024).toFixed(2)} GB`}
      />

      <CostMetricCard
        title="Storage"
        icon={StorageIcon}
        metrics={metrics.storage}
        formatValue={(v) => `${v.toFixed(2)} MB`}
        formatLimit={(l) => `${(l / 1024).toFixed(2)} GB`}
      />

      <CostMetricCard
        title="Realtime Connections"
        icon={TrendingUpIcon}
        metrics={metrics.realtimeConnections}
        formatValue={(v) => `${v}`}
      />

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
