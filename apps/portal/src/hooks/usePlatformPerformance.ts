import { useQuery } from "@tanstack/react-query";
import { API_OPERATIONS } from "@brightpath/shared/api";
import { backendApi } from "@/lib/api/backendApi";

export interface PerformanceMetric {
  endpoint: string;
  avg_latency_ms: number;
  p95_latency_ms: number;
  p99_latency_ms: number;
  request_count: number;
  error_rate: number;
}

export interface HourlyPerformancePoint {
  time: string;
  latency: number;
  requests: number;
  errors: number;
}

export interface PageLoadMetric {
  page: string;
  avg_load_ms: number;
  first_contentful_paint: number;
  time_to_interactive: number;
}

export interface PlatformPerformance {
  telemetryAvailable: boolean;
  unavailableReason?: string;
  hourlyData: HourlyPerformancePoint[];
  endpoints: PerformanceMetric[];
  pageLoads: PageLoadMetric[];
  avgLatency: number | null;
  totalRequests: number | null;
  avgErrorRate: number | null;
  uptime: number | null;
}

const EMPTY_PERFORMANCE: PlatformPerformance = {
  telemetryAvailable: false,
  unavailableReason: "Platform performance telemetry is not available for this deployment.",
  hourlyData: [],
  endpoints: [],
  pageLoads: [],
  avgLatency: null,
  totalRequests: null,
  avgErrorRate: null,
  uptime: null,
};

/**
 * No approved platform telemetry producer exists. Keep unavailable distinct
 * from measured zero and do not probe a speculative backend route.
 */
export function usePlatformPerformance() {
  return useQuery<PlatformPerformance>({
    queryKey: ["platform-performance"],
    queryFn: async () => EMPTY_PERFORMANCE,
  });
}

/** FR-019: the one measured value the backend publishes for this screen; null means unmeasured. */
export function usePlatformDatabaseSize() {
  return useQuery({
    queryKey: ["platform-database-size"],
    retry: false,
    queryFn: async () => {
      const operation = API_OPERATIONS.AnalyticsPlatformMetricsController_fetchPerformanceMetrics;
      const { data } = await backendApi.get<{ databaseSize: string }>(
        operation.path.replace(/^\/api\/v1/, "")
      );
      return data.databaseSize === "unknown" ? null : data.databaseSize;
    },
  });
}
