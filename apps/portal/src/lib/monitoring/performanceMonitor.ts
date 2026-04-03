/**
 * Performance Monitoring System
 * Tracks application performance metrics and identifies bottlenecks
 */

import { prodConsole } from "@/lib/production-logger";
import { errorReporter } from "./errorReporting";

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
const PERFORMANCE_BUDGETS: PerformanceBudget[] = [
  { metric: 'page_load_time', budget: 3000, unit: 'ms', severity: 'warning' },
  { metric: 'first_contentful_paint', budget: 2000, unit: 'ms', severity: 'warning' },
  { metric: 'largest_contentful_paint', budget: 4000, unit: 'ms', severity: 'error' },
  { metric: 'cumulative_layout_shift', budget: 0.1, unit: 'count', severity: 'warning' },
  { metric: 'first_input_delay', budget: 100, unit: 'ms', severity: 'error' },
  { metric: 'bundle_size', budget: 1000000, unit: 'bytes', severity: 'warning' }, // 1MB
  { metric: 'api_response_time', budget: 1000, unit: 'ms', severity: 'warning' },
  { metric: 'database_query_time', budget: 500, unit: 'ms', severity: 'warning' },
];

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private observer: PerformanceObserver | null = null;
  private isMonitoring = false;
  private memoryIntervalId: ReturnType<typeof setInterval> | null = null;
  private reportingIntervalId: ReturnType<typeof setInterval> | null = null;

  /**
   * Start performance monitoring
   */
  startMonitoring(): void {
    if (this.isMonitoring) {
      prodConsole.warn('Performance monitoring already started');
      return;
    }

    this.isMonitoring = true;
    prodConsole.log('Starting performance monitoring');

    // Set up Performance Observer
    this.setupPerformanceObserver();

    // Monitor resource loading
    this.monitorResourceLoading();

    // Monitor API calls
    this.monitorAPIPerformance();

    // Monitor memory usage
    this.monitorMemoryUsage();

    // Set up periodic reporting
    this.setupPeriodicReporting();
  }

  /**
   * Stop performance monitoring
   */
  stopMonitoring(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.memoryIntervalId) {
      clearInterval(this.memoryIntervalId);
      this.memoryIntervalId = null;
    }
    if (this.reportingIntervalId) {
      clearInterval(this.reportingIntervalId);
      this.reportingIntervalId = null;
    }
    this.isMonitoring = false;
    prodConsole.log('Performance monitoring stopped');
  }

  /**
   * Record a performance metric
   */
  recordMetric(metric: Omit<PerformanceMetric, 'timestamp'>): void {
    const fullMetric: PerformanceMetric = {
      ...metric,
      timestamp: new Date().toISOString(),
    };

    this.metrics.push(fullMetric);

    // Check against performance budgets
    this.checkPerformanceBudget(fullMetric);

    // Keep only recent metrics (last 1000)
    if (this.metrics.length > 1000) {
      this.metrics = this.metrics.slice(-1000);
    }

    // Log in development
    if (import.meta.env.DEV) {
      prodConsole.log(`Performance: ${metric.name} = ${metric.value}${metric.unit}`, metric.tags);
    }
  }

  /**
   * Set up Performance Observer
   */
  private setupPerformanceObserver(): void {
    if (!('PerformanceObserver' in window)) {
      prodConsole.warn('PerformanceObserver not supported');
      return;
    }

    try {
      this.observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          this.processPerformanceEntry(entry);
        }
      });

      // Observe different types of performance entries
      const entryTypes = ['navigation', 'paint', 'largest-contentful-paint', 'layout-shift', 'first-input'];

      for (const entryType of entryTypes) {
        try {
          this.observer.observe({ entryTypes: [entryType] });
        } catch {
          // Some entry types might not be supported
          prodConsole.warn(`Performance entry type '${entryType}' not supported`);
        }
      }

    } catch (error) {
      prodConsole.error('Failed to setup Performance Observer:', error);
    }
  }

  /**
   * Process performance entries
   */
  private processPerformanceEntry(entry: PerformanceEntry): void {
    switch (entry.entryType) {
      case 'navigation':
        this.processNavigationEntry(entry as PerformanceNavigationTiming);
        break;
      case 'paint':
        this.processPaintEntry(entry);
        break;
      case 'largest-contentful-paint':
        this.recordMetric({
          name: 'largest_contentful_paint',
          value: entry.startTime,
          unit: 'ms',
          tags: { page: window.location.pathname },
        });
        break;
      case 'layout-shift': {
        const layoutEntry = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
        if (!layoutEntry.hadRecentInput) {
          this.recordMetric({
            name: 'cumulative_layout_shift',
            value: layoutEntry.value ?? 0,
            unit: 'count',
            tags: { page: window.location.pathname },
          });
        }
        break;
      }
      case 'first-input':
        this.recordMetric({
          name: 'first_input_delay',
          value: entry.duration,
          unit: 'ms',
          tags: { page: window.location.pathname },
        });
        break;
    }
  }

  /**
   * Process navigation timing
   */
  private processNavigationEntry(entry: PerformanceNavigationTiming): void {
    const metrics = [
      { name: 'page_load_time', value: entry.loadEventEnd - entry.loadEventStart },
      { name: 'dom_content_loaded', value: entry.domContentLoadedEventEnd - entry.domContentLoadedEventStart },
      { name: 'dns_lookup_time', value: entry.domainLookupEnd - entry.domainLookupStart },
      { name: 'tcp_connect_time', value: entry.connectEnd - entry.connectStart },
      { name: 'server_response_time', value: entry.responseEnd - entry.requestStart },
      { name: 'dom_processing_time', value: entry.domComplete - entry.domLoading },
    ];

    for (const metric of metrics) {
      if (metric.value > 0) {
        this.recordMetric({
          name: metric.name,
          value: metric.value,
          unit: 'ms',
          tags: { page: window.location.pathname },
        });
      }
    }
  }

  /**
   * Process paint timing
   */
  private processPaintEntry(entry: PerformanceEntry): void {
    if (entry.name === 'first-contentful-paint') {
      this.recordMetric({
        name: 'first_contentful_paint',
        value: entry.startTime,
        unit: 'ms',
        tags: { page: window.location.pathname },
      });
    } else if (entry.name === 'first-paint') {
      this.recordMetric({
        name: 'first_paint',
        value: entry.startTime,
        unit: 'ms',
        tags: { page: window.location.pathname },
      });
    }
  }

  /**
   * Monitor resource loading performance
   */
  private monitorResourceLoading(): void {
    // Monitor bundle size
    if ('navigator' in window && 'connection' in navigator) {
      const connection = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
      if (connection) {
        this.recordMetric({
          name: 'network_effective_type',
          value: connection.effectiveType === '4g' ? 4 : connection.effectiveType === '3g' ? 3 : 2,
          unit: 'count',
          tags: { type: connection.effectiveType },
        });
      }
    }

    // Monitor resource timing
    window.addEventListener('load', () => {
      setTimeout(() => {
        const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
        let totalSize = 0;
        let slowResources = 0;

        for (const resource of resources) {
          const size = resource.transferSize || 0;
          const duration = resource.responseEnd - resource.requestStart;

          totalSize += size;

          if (duration > 1000) { // Slow resource > 1s
            slowResources++;
            this.recordMetric({
              name: 'slow_resource',
              value: duration,
              unit: 'ms',
              tags: {
                url: resource.name,
                type: resource.initiatorType,
              },
            });
          }
        }

        this.recordMetric({
          name: 'total_resource_size',
          value: totalSize,
          unit: 'bytes',
          tags: { page: window.location.pathname },
        });

        this.recordMetric({
          name: 'slow_resources_count',
          value: slowResources,
          unit: 'count',
          tags: { page: window.location.pathname },
        });
      }, 1000);
    });
  }

  /**
   * Monitor API performance
   */
  private monitorAPIPerformance(): void {
    // Intercept fetch calls
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      const startTime = performance.now();
      const url = typeof args[0] === 'string' ? args[0] : args[0].url;

      try {
        const response = await originalFetch(...args);
        const duration = performance.now() - startTime;

        this.recordMetric({
          name: 'api_response_time',
          value: duration,
          unit: 'ms',
          tags: {
            url: url.split('?')[0], // Remove query params
            status: response.status.toString(),
            method: args[1]?.method || 'GET',
          },
        });

        return response;
      } catch (error) {
        const duration = performance.now() - startTime;

        this.recordMetric({
          name: 'api_error',
          value: duration,
          unit: 'ms',
          tags: {
            url: url.split('?')[0],
            error: 'network_error',
          },
        });

        throw error;
      }
    };
  }

  /**
   * Monitor memory usage
   */
  private monitorMemoryUsage(): void {
    if ('memory' in performance) {
      const memory = (performance as Performance & { memory?: { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number } }).memory;

      this.memoryIntervalId = setInterval(() => {
        this.recordMetric({
          name: 'memory_used',
          value: memory.usedJSHeapSize,
          unit: 'bytes',
        });

        this.recordMetric({
          name: 'memory_total',
          value: memory.totalJSHeapSize,
          unit: 'bytes',
        });

        // Check for memory leaks
        const memoryUsagePercent = (memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100;
        if (memoryUsagePercent > 80) {
          this.recordMetric({
            name: 'memory_usage_high',
            value: memoryUsagePercent,
            unit: '%',
            threshold: 80,
          });
        }
      }, 30000); // Check every 30 seconds
    }
  }

  /**
   * Check performance budget violations
   */
  private checkPerformanceBudget(metric: PerformanceMetric): void {
    const budget = PERFORMANCE_BUDGETS.find(b => b.metric === metric.name);
    if (!budget) return;

    if (metric.value > budget.budget) {
      const violation = {
        metric: metric.name,
        actual: metric.value,
        budget: budget.budget,
        severity: budget.severity,
      };

      prodConsole.warn(`Performance budget violation: ${metric.name}`, violation);

      // Report critical violations
      if (budget.severity === 'error') {
        errorReporter.reportError(
          new Error(`Performance budget exceeded: ${metric.name} = ${metric.value}${metric.unit} (budget: ${budget.budget}${budget.unit})`),
          {
            severity: 'medium',
            tags: { component: 'performance', metric: metric.name },
            extra: { violation },
          }
        );
      }
    }
  }

  /**
   * Set up periodic performance reporting
   */
  private setupPeriodicReporting(): void {
    // Report every 5 minutes in production
    if (import.meta.env.PROD) {
      this.reportingIntervalId = setInterval(() => {
        this.generatePerformanceReport();
      }, 300000);
    }
  }

  /**
   * Generate performance report
   */
  generatePerformanceReport(timeframeMinutes: number = 60): PerformanceReport {
    const now = new Date();
    const cutoff = new Date(now.getTime() - timeframeMinutes * 60 * 1000);

    // Filter recent metrics
    const recentMetrics = this.metrics.filter(
      m => new Date(m.timestamp) > cutoff
    );

    // Find budget violations
    const budgetViolations = [];
    for (const budget of PERFORMANCE_BUDGETS) {
      const relevantMetrics = recentMetrics.filter(m => m.name === budget.metric);
      if (relevantMetrics.length === 0) continue;

      const avgValue = relevantMetrics.reduce((sum, m) => sum + m.value, 0) / relevantMetrics.length;
      if (avgValue > budget.budget) {
        budgetViolations.push({
          metric: budget.metric,
          actual: avgValue,
          budget: budget.budget,
          severity: budget.severity,
        });
      }
    }

    // Generate recommendations
    const recommendations = this.generateRecommendations(recentMetrics, budgetViolations);

    return {
      timeframe: `Last ${timeframeMinutes} minutes`,
      metrics: recentMetrics,
      budgetViolations,
      recommendations,
    };
  }

  /**
   * Generate performance recommendations
   */
  private generateRecommendations(
    metrics: PerformanceMetric[],
    violations: Array<{ metric: string; actual: number; budget: number; severity: string }>
  ): string[] {
    const recommendations: string[] = [];

    for (const violation of violations) {
      switch (violation.metric) {
        case 'page_load_time':
          recommendations.push('Consider code splitting and lazy loading to reduce initial bundle size');
          break;
        case 'first_contentful_paint':
          recommendations.push('Optimize critical rendering path and minimize render-blocking resources');
          break;
        case 'largest_contentful_paint':
          recommendations.push('Optimize images and ensure LCP element loads quickly');
          break;
        case 'cumulative_layout_shift':
          recommendations.push('Specify dimensions for images and avoid inserting content above existing content');
          break;
        case 'first_input_delay':
          recommendations.push('Minimize JavaScript execution time and consider code splitting');
          break;
        case 'api_response_time':
          recommendations.push('Optimize database queries and consider caching frequently requested data');
          break;
        case 'bundle_size':
          recommendations.push('Analyze bundle composition and remove unused dependencies');
          break;
      }
    }

    // Check for memory issues
    const memoryMetrics = metrics.filter(m => m.name === 'memory_usage_high');
    if (memoryMetrics.length > 0) {
      recommendations.push('Investigate potential memory leaks and optimize component cleanup');
    }

    return [...new Set(recommendations)]; // Remove duplicates
  }

  /**
   * Get performance summary
   */
  getPerformanceSummary(): {
    status: 'good' | 'needs_improvement' | 'poor';
    score: number;
    keyMetrics: Record<string, number>;
  } {
    const recentMetrics = this.metrics.slice(-100); // Last 100 metrics
    let score = 100;
    const keyMetrics: Record<string, number> = {};

    // Calculate key metrics averages
    const metricGroups = ['page_load_time', 'first_contentful_paint', 'api_response_time'];

    for (const metricName of metricGroups) {
      const relevantMetrics = recentMetrics.filter(m => m.name === metricName);
      if (relevantMetrics.length > 0) {
        keyMetrics[metricName] = relevantMetrics.reduce((sum, m) => sum + m.value, 0) / relevantMetrics.length;
      }
    }

    // Calculate score based on budget violations
    const violations = PERFORMANCE_BUDGETS.filter(budget => {
      const avgValue = keyMetrics[budget.metric];
      return avgValue && avgValue > budget.budget;
    });

    score -= violations.length * 15; // -15 points per violation

    let status: 'good' | 'needs_improvement' | 'poor';
    if (score >= 80) status = 'good';
    else if (score >= 60) status = 'needs_improvement';
    else status = 'poor';

    return { status, score: Math.max(0, score), keyMetrics };
  }
}

// Singleton instance
export const performanceMonitor = new PerformanceMonitor();

// Auto-start monitoring
if (typeof window !== 'undefined') {
  // Start after DOM is loaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      performanceMonitor.startMonitoring();
    });
  } else {
    performanceMonitor.startMonitoring();
  }
}
