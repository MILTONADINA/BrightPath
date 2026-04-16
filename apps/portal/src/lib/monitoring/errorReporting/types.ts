export interface ErrorContext {
  userId?: string;
  tenantId?: string;
  schoolId?: string;
  userAgent?: string;
  url?: string;
  timestamp?: string;
  severity: "low" | "medium" | "high" | "critical";
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

export interface PerformanceMetric {
  name: string;
  value: number;
  unit: "ms" | "bytes" | "count" | "percentage";
  tags?: Record<string, string>;
  timestamp?: string;
}
