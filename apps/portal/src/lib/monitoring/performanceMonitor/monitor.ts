/**
 * Performance Monitoring System
 * Tracks application performance metrics and identifies bottlenecks
 */

import { prodConsole } from "@/lib/production-logger";
import { errorReporter } from "../errorReporting";
import type { PerformanceMetric, PerformanceReport } from "./types";
import { PERFORMANCE_BUDGETS } from "./types";

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private observer: PerformanceObserver | null = null;
  private isMonitoring = false;
  private memoryIntervalId: ReturnType<typeof setInterval> | null = null;
  private reportingIntervalId: ReturnType<typeof setInterval> | null = null;

  startMonitoring(): void {
    if (this.isMonitoring) { prodConsole.warn('Performance monitoring already started'); return; }
    this.isMonitoring = true;
    prodConsole.log('Starting performance monitoring');
    this.setupPerformanceObserver();
    this.monitorResourceLoading();
    this.monitorAPIPerformance();
    this.monitorMemoryUsage();
    this.setupPeriodicReporting();
  }

  stopMonitoring(): void {
    if (this.observer) { this.observer.disconnect(); this.observer = null; }
    if (this.memoryIntervalId) { clearInterval(this.memoryIntervalId); this.memoryIntervalId = null; }
    if (this.reportingIntervalId) { clearInterval(this.reportingIntervalId); this.reportingIntervalId = null; }
    this.isMonitoring = false;
    prodConsole.log('Performance monitoring stopped');
  }

  recordMetric(metric: Omit<PerformanceMetric, 'timestamp'>): void {
    const fullMetric: PerformanceMetric = { ...metric, timestamp: new Date().toISOString() };
    this.metrics.push(fullMetric);
    this.checkPerformanceBudget(fullMetric);
    if (this.metrics.length > 1000) this.metrics = this.metrics.slice(-1000);
    if (import.meta.env.DEV) {
      prodConsole.log(`Performance: ${metric.name} = ${metric.value}${metric.unit}`, metric.tags);
    }
  }

  private setupPerformanceObserver(): void {
    if (!('PerformanceObserver' in window)) { prodConsole.warn('PerformanceObserver not supported'); return; }
    try {
      this.observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) this.processPerformanceEntry(entry);
      });
      const entryTypes = ['navigation', 'paint', 'largest-contentful-paint', 'layout-shift', 'first-input'];
      for (const entryType of entryTypes) {
        try { this.observer.observe({ entryTypes: [entryType] }); }
        catch { prodConsole.warn(`Performance entry type '${entryType}' not supported`); }
      }
    } catch (error) { prodConsole.error('Failed to setup Performance Observer:', error); }
  }

  private processPerformanceEntry(entry: PerformanceEntry): void {
    switch (entry.entryType) {
      case 'navigation': this.processNavigationEntry(entry as PerformanceNavigationTiming); break;
      case 'paint': this.processPaintEntry(entry); break;
      case 'largest-contentful-paint':
        this.recordMetric({ name: 'largest_contentful_paint', value: entry.startTime, unit: 'ms', tags: { page: window.location.pathname } });
        break;
      case 'layout-shift': {
        const layoutEntry = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
        if (!layoutEntry.hadRecentInput) {
          this.recordMetric({ name: 'cumulative_layout_shift', value: layoutEntry.value ?? 0, unit: 'count', tags: { page: window.location.pathname } });
        }
        break;
      }
      case 'first-input':
        this.recordMetric({ name: 'first_input_delay', value: entry.duration, unit: 'ms', tags: { page: window.location.pathname } });
        break;
    }
  }

  private processNavigationEntry(entry: PerformanceNavigationTiming): void {
    const metrics = [
      { name: 'page_load_time', value: entry.loadEventEnd - entry.loadEventStart },
      { name: 'dom_content_loaded', value: entry.domContentLoadedEventEnd - entry.domContentLoadedEventStart },
      { name: 'dns_lookup_time', value: entry.domainLookupEnd - entry.domainLookupStart },
      { name: 'tcp_connect_time', value: entry.connectEnd - entry.connectStart },
      { name: 'server_response_time', value: entry.responseEnd - entry.requestStart },
      { name: 'dom_processing_time', value: entry.domComplete - entry.responseEnd },
    ];
    for (const metric of metrics) {
      if (metric.value > 0) this.recordMetric({ name: metric.name, value: metric.value, unit: 'ms', tags: { page: window.location.pathname } });
    }
  }

  private processPaintEntry(entry: PerformanceEntry): void {
    if (entry.name === 'first-contentful-paint') {
      this.recordMetric({ name: 'first_contentful_paint', value: entry.startTime, unit: 'ms', tags: { page: window.location.pathname } });
    } else if (entry.name === 'first-paint') {
      this.recordMetric({ name: 'first_paint', value: entry.startTime, unit: 'ms', tags: { page: window.location.pathname } });
    }
  }

  private monitorResourceLoading(): void {
    if ('navigator' in window && 'connection' in navigator) {
      const connection = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
      if (connection) {
        this.recordMetric({ name: 'network_effective_type', value: connection.effectiveType === '4g' ? 4 : connection.effectiveType === '3g' ? 3 : 2, unit: 'count', tags: { type: connection.effectiveType ?? 'unknown' } });
      }
    }
    window.addEventListener('load', () => {
      setTimeout(() => {
        const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
        let totalSize = 0; let slowResources = 0;
        for (const resource of resources) {
          const size = resource.transferSize || 0; const duration = resource.responseEnd - resource.requestStart;
          totalSize += size;
          if (duration > 1000) {
            slowResources++;
            this.recordMetric({ name: 'slow_resource', value: duration, unit: 'ms', tags: { url: resource.name, type: resource.initiatorType } });
          }
        }
        this.recordMetric({ name: 'total_resource_size', value: totalSize, unit: 'bytes', tags: { page: window.location.pathname } });
        this.recordMetric({ name: 'slow_resources_count', value: slowResources, unit: 'count', tags: { page: window.location.pathname } });
      }, 1000);
    });
  }

  private monitorAPIPerformance(): void {
    const originalFetch = window.fetch;
    // The wrapper below needs the instance, and its own `this` is the caller's
    // receiver, so capture the recording path in a closure.
    const record = (metric: Omit<PerformanceMetric, 'timestamp'>): void => this.recordMetric(metric);
    // A normal function, not an arrow: it must forward the receiver the caller
    // used. Native fetch is a Window operation, so it throws an Illegal
    // invocation TypeError when `this` is not the Window; the wrapper keeps
    // whatever `window.fetch(...)` supplies (INV-SEC-047 forbids naming a global
    // object as a value, so `this` is the only way to carry it).
    window.fetch = async function (this: unknown, ...args: Parameters<typeof fetch>) {
      const startTime = performance.now();
      const target = args[0];
      const url = typeof target === 'string' ? target : target instanceof URL ? target.href : target.url;
      try {
        const response: Response = await originalFetch.call(this, ...args);
        const duration = performance.now() - startTime;
        record({ name: 'api_response_time', value: duration, unit: 'ms', tags: { url: url.split('?')[0], status: response.status.toString(), method: args[1]?.method || 'GET' } });
        return response;
      } catch (error) {
        const duration = performance.now() - startTime;
        record({ name: 'api_error', value: duration, unit: 'ms', tags: { url: url.split('?')[0], error: 'network_error' } });
        throw error;
      }
    };
  }

  private monitorMemoryUsage(): void {
    const memory = (performance as Performance & { memory?: { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
    if (memory) {
      this.memoryIntervalId = setInterval(() => {
        this.recordMetric({ name: 'memory_used', value: memory.usedJSHeapSize, unit: 'bytes' });
        this.recordMetric({ name: 'memory_total', value: memory.totalJSHeapSize, unit: 'bytes' });
        const memoryUsagePercent = (memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100;
        if (memoryUsagePercent > 80) {
          this.recordMetric({ name: 'memory_usage_high', value: memoryUsagePercent, unit: '%', threshold: 80 });
        }
      }, 30000);
    }
  }

  private checkPerformanceBudget(metric: PerformanceMetric): void {
    const budget = PERFORMANCE_BUDGETS.find(b => b.metric === metric.name);
    if (!budget) return;
    if (metric.value > budget.budget) {
      const violation = { metric: metric.name, actual: metric.value, budget: budget.budget, severity: budget.severity };
      prodConsole.warn(`Performance budget violation: ${metric.name}`, violation);
      if (budget.severity === 'error') {
        void errorReporter.reportError( // reportError catches its own errors
          new Error(`Performance budget exceeded: ${metric.name} = ${metric.value}${metric.unit} (budget: ${budget.budget}${budget.unit})`),
          { severity: 'medium', tags: { component: 'performance', metric: metric.name }, extra: { violation } }
        );
      }
    }
  }

  private setupPeriodicReporting(): void {
    if (import.meta.env.PROD) {
      this.reportingIntervalId = setInterval(() => { this.generatePerformanceReport(); }, 300000);
    }
  }

  generatePerformanceReport(timeframeMinutes: number = 60): PerformanceReport {
    const now = new Date(); const cutoff = new Date(now.getTime() - timeframeMinutes * 60 * 1000);
    const recentMetrics = this.metrics.filter(m => new Date(m.timestamp) > cutoff);
    const budgetViolations = [];
    for (const budget of PERFORMANCE_BUDGETS) {
      const relevantMetrics = recentMetrics.filter(m => m.name === budget.metric);
      if (relevantMetrics.length === 0) continue;
      const avgValue = relevantMetrics.reduce((sum, m) => sum + m.value, 0) / relevantMetrics.length;
      if (avgValue > budget.budget) { budgetViolations.push({ metric: budget.metric, actual: avgValue, budget: budget.budget, severity: budget.severity }); }
    }
    const recommendations = this.generateRecommendations(recentMetrics, budgetViolations);
    return { timeframe: `Last ${timeframeMinutes} minutes`, metrics: recentMetrics, budgetViolations, recommendations };
  }

  private generateRecommendations(metrics: PerformanceMetric[], violations: Array<{ metric: string; actual: number; budget: number; severity: string }>): string[] {
    const recommendations: string[] = [];
    for (const violation of violations) {
      switch (violation.metric) {
        case 'page_load_time': recommendations.push('Consider code splitting and lazy loading to reduce initial bundle size'); break;
        case 'first_contentful_paint': recommendations.push('Optimize critical rendering path and minimize render-blocking resources'); break;
        case 'largest_contentful_paint': recommendations.push('Optimize images and ensure LCP element loads quickly'); break;
        case 'cumulative_layout_shift': recommendations.push('Specify dimensions for images and avoid inserting content above existing content'); break;
        case 'first_input_delay': recommendations.push('Minimize JavaScript execution time and consider code splitting'); break;
        case 'api_response_time': recommendations.push('Optimize database queries and consider caching frequently requested data'); break;
        case 'bundle_size': recommendations.push('Analyze bundle composition and remove unused dependencies'); break;
      }
    }
    const memoryMetrics = metrics.filter(m => m.name === 'memory_usage_high');
    if (memoryMetrics.length > 0) recommendations.push('Investigate potential memory leaks and optimize component cleanup');
    return [...new Set(recommendations)];
  }

  getPerformanceSummary(): { status: 'good' | 'needs_improvement' | 'poor'; score: number; keyMetrics: Record<string, number> } {
    const recentMetrics = this.metrics.slice(-100);
    let score = 100;
    const keyMetrics: Record<string, number> = {};
    const metricGroups = ['page_load_time', 'first_contentful_paint', 'api_response_time'];
    for (const metricName of metricGroups) {
      const relevantMetrics = recentMetrics.filter(m => m.name === metricName);
      if (relevantMetrics.length > 0) keyMetrics[metricName] = relevantMetrics.reduce((sum, m) => sum + m.value, 0) / relevantMetrics.length;
    }
    const violations = PERFORMANCE_BUDGETS.filter(budget => { const avgValue = keyMetrics[budget.metric]; return avgValue && avgValue > budget.budget; });
    score -= violations.length * 15;
    let status: 'good' | 'needs_improvement' | 'poor';
    if (score >= 80) status = 'good'; else if (score >= 60) status = 'needs_improvement'; else status = 'poor';
    return { status, score: Math.max(0, score), keyMetrics };
  }
}

export const performanceMonitor = new PerformanceMonitor();

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { performanceMonitor.startMonitoring(); });
  } else {
    performanceMonitor.startMonitoring();
  }
}
