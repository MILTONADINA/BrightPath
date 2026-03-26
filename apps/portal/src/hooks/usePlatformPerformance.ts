import { useQuery } from "@tanstack/react-query";
import { subHours, format } from "date-fns";

export interface PerformanceMetric {
  endpoint: string;
  avg_latency_ms: number;
  p95_latency_ms: number;
  p99_latency_ms: number;
  request_count: number;
  error_rate: number;
}

export function usePlatformPerformance() {
  return useQuery({
    queryKey: ["platform-performance"],
    queryFn: async () => {
      // Simulated performance data
      const hourlyData = Array.from({ length: 24 }, (_, i) => {
        const hour = subHours(new Date(), 23 - i);
        return {
          time: format(hour, "HH:mm"),
          latency: Math.floor(Math.random() * 100) + 50,
          requests: Math.floor(Math.random() * 500) + 100,
          errors: Math.floor(Math.random() * 10),
        };
      });

      const endpoints: PerformanceMetric[] = [
        { endpoint: "/api/auth/login", avg_latency_ms: 45, p95_latency_ms: 120, p99_latency_ms: 250, request_count: 15420, error_rate: 0.1 },
        { endpoint: "/api/students", avg_latency_ms: 82, p95_latency_ms: 180, p99_latency_ms: 320, request_count: 28560, error_rate: 0.2 },
        { endpoint: "/api/classes", avg_latency_ms: 65, p95_latency_ms: 150, p99_latency_ms: 280, request_count: 12340, error_rate: 0.1 },
        { endpoint: "/api/grades", avg_latency_ms: 95, p95_latency_ms: 220, p99_latency_ms: 450, request_count: 8920, error_rate: 0.5 },
        { endpoint: "/api/attendance", avg_latency_ms: 55, p95_latency_ms: 130, p99_latency_ms: 240, request_count: 35680, error_rate: 0.1 },
        { endpoint: "/api/payments", avg_latency_ms: 320, p95_latency_ms: 650, p99_latency_ms: 1200, request_count: 5240, error_rate: 1.2 },
        { endpoint: "/api/reports", avg_latency_ms: 450, p95_latency_ms: 980, p99_latency_ms: 2100, request_count: 2180, error_rate: 0.8 },
      ];

      const pageLoads = [
        { page: "Dashboard", avg_load_ms: 850, first_contentful_paint: 400, time_to_interactive: 1200 },
        { page: "Student List", avg_load_ms: 1200, first_contentful_paint: 550, time_to_interactive: 1800 },
        { page: "Grade Entry", avg_load_ms: 980, first_contentful_paint: 480, time_to_interactive: 1500 },
        { page: "Reports", avg_load_ms: 1800, first_contentful_paint: 750, time_to_interactive: 2500 },
        { page: "Settings", avg_load_ms: 650, first_contentful_paint: 320, time_to_interactive: 900 },
      ];

      const avgLatency = endpoints.reduce((sum, e) => sum + e.avg_latency_ms, 0) / endpoints.length;
      const totalRequests = endpoints.reduce((sum, e) => sum + e.request_count, 0);
      const avgErrorRate = endpoints.reduce((sum, e) => sum + e.error_rate, 0) / endpoints.length;
      const uptime = 99.95;

      return { hourlyData, endpoints, pageLoads, avgLatency, totalRequests, avgErrorRate, uptime };
    },
  });
}
