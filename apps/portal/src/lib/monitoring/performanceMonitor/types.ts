export interface PerformanceMetric {
  name: string;
  value: number;
  unit: 'ms' | 'bytes' | 'count' | '%';
  timestamp: string;
  tags?: Record<string, string>;
  threshold?: number;
}

export interface PerformanceBudget {
  metric: string;
  budget: number;
  unit: 'ms' | 'bytes' | 'count' | '%';
  severity: 'warning' | 'error';
}

export interface PerformanceReport {
  timeframe: string;
  metrics: PerformanceMetric[];
  budgetViolations: Array<{
    metric: string;
    actual: number;
    budget: number;
    severity: 'warning' | 'error';
  }>;
  recommendations: string[];
}

// Performance budgets for key metrics
export const PERFORMANCE_BUDGETS: PerformanceBudget[] = [
  { metric: 'page_load_time', budget: 3000, unit: 'ms', severity: 'warning' },
  { metric: 'first_contentful_paint', budget: 2000, unit: 'ms', severity: 'warning' },
  { metric: 'largest_contentful_paint', budget: 4000, unit: 'ms', severity: 'error' },
  { metric: 'cumulative_layout_shift', budget: 0.1, unit: 'count', severity: 'warning' },
  { metric: 'first_input_delay', budget: 100, unit: 'ms', severity: 'error' },
  { metric: 'bundle_size', budget: 1000000, unit: 'bytes', severity: 'warning' },
  { metric: 'api_response_time', budget: 1000, unit: 'ms', severity: 'warning' },
  { metric: 'database_query_time', budget: 500, unit: 'ms', severity: 'warning' },
];
