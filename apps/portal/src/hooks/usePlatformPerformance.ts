import { useQuery } from "@tanstack/react-query";
import { fetchPerformanceMetrics } from "@/lib/api/analytics/tracking";
import { fetchPlatformPerformance } from "@/lib/api/platform/performance";

export interface PerformanceMetric {
  endpoint: string;
  /** Null where the route has no sample. */
  avg_latency_ms: number | null;
  /** Percentiles are not measured: null, never an estimate. */
  p95_latency_ms: number | null;
  p99_latency_ms: number | null;
  request_count: number;
  error_rate: number | null;
}

export interface HourlyPerformancePoint {
  time: string;
  latency: number | null;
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

const rate = (errors: number, requests: number) =>
  requests ? Math.round((errors / requests) * 10000) / 100 : null;

/**
 * The last 24 hours of the durable request store (J056). A failed read throws;
 * uptime, percentiles and page loads are not measured and stay empty.
 */
export function usePlatformPerformance() {
  return useQuery<PlatformPerformance>({
    queryKey: ["platform-performance"],
    retry: false,
    queryFn: async () => {
      const data = await fetchPlatformPerformance();
      return {
        telemetryAvailable: true,
        hourlyData: data.hourly.map((point) => ({
          time: new Date(point.hour).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          latency: point.average_latency_ms,
          requests: point.request_count,
          errors: point.error_count,
        })),
        endpoints: data.endpoints.map((row) => ({
          endpoint: `${row.method} ${row.route}`,
          avg_latency_ms: row.average_latency_ms,
          p95_latency_ms: null,
          p99_latency_ms: null,
          request_count: row.request_count,
          error_rate: rate(row.error_count, row.request_count),
        })),
        pageLoads: [],
        avgLatency: data.average_latency_ms,
        totalRequests: data.request_count,
        avgErrorRate: rate(data.error_count, data.request_count),
        uptime: null,
      };
    },
  });
}

/** FR-019: the one measured value the backend publishes for this screen; null means unmeasured. */
export function usePlatformDatabaseSize() {
  return useQuery({
    queryKey: ["platform-database-size"],
    retry: false,
    queryFn: async () => {
      const data: { databaseSize: string } = await fetchPerformanceMetrics();
      return data.databaseSize === "unknown" ? null : data.databaseSize;
    },
  });
}
