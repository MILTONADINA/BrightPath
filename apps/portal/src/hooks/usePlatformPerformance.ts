import { useQuery } from "@tanstack/react-query";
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
  hourlyData: HourlyPerformancePoint[];
  endpoints: PerformanceMetric[];
  pageLoads: PageLoadMetric[];
  avgLatency: number;
  totalRequests: number;
  avgErrorRate: number;
  uptime: number | null;
}

const EMPTY_PERFORMANCE: PlatformPerformance = {
  hourlyData: [],
  endpoints: [],
  pageLoads: [],
  avgLatency: 0,
  totalRequests: 0,
  avgErrorRate: 0,
  uptime: null,
};

/**
 * Real APM/performance telemetry for the platform. The portal calls the
 * backend metrics endpoint; until a telemetry pipeline is wired the backend
 * returns empty series, which we surface as an honest "no data" state rather
 * than fabricating latency/request numbers. We never invent metrics here.
 */
export function usePlatformPerformance() {
  return useQuery<PlatformPerformance>({
    queryKey: ["platform-performance"],
    queryFn: async () => {
      try {
        const { data } = await backendApi.get<Partial<PlatformPerformance>>(
          "/platform/performance"
        );
        return {
          hourlyData: data?.hourlyData ?? [],
          endpoints: data?.endpoints ?? [],
          pageLoads: data?.pageLoads ?? [],
          avgLatency: data?.avgLatency ?? 0,
          totalRequests: data?.totalRequests ?? 0,
          avgErrorRate: data?.avgErrorRate ?? 0,
          uptime: data?.uptime ?? null,
        };
      } catch (err) {
        // No telemetry endpoint / pipeline yet: degrade to an honest empty
        // state instead of fabricated metrics. A 404/501 is expected until
        // the backend exposes real APM data.
        const status = (err as { response?: { status?: number } })?.response
          ?.status;
        if (status === 404 || status === 501) {
          return EMPTY_PERFORMANCE;
        }
        throw err;
      }
    },
  });
}
