/**
 * Tests for src/lib/monitoring/performanceMonitor.ts
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/monitoring/errorReporting', () => ({
  errorReporter: { reportError: vi.fn().mockResolvedValue(undefined) },
}));

import { performanceMonitor } from '@/lib/monitoring/performanceMonitor';

beforeEach(() => {
  vi.clearAllMocks();
  // Reset monitor state
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pm = performanceMonitor as any;
  pm.metrics = [];
  pm.isMonitoring = false;
  if (pm.observer) {
    try { pm.observer.disconnect(); } catch { /* ignore */ }
    pm.observer = null;
  }
  if (pm.memoryIntervalId) {
    clearInterval(pm.memoryIntervalId);
    pm.memoryIntervalId = null;
  }
  if (pm.reportingIntervalId) {
    clearInterval(pm.reportingIntervalId);
    pm.reportingIntervalId = null;
  }
});

afterEach(() => {
  performanceMonitor.stopMonitoring();
});

// ------------------------------------------------------------------ recordMetric
describe('performanceMonitor.recordMetric', () => {
  it('stores a metric without throwing', () => {
    expect(() =>
      performanceMonitor.recordMetric({ name: 'api_response_time', value: 200, unit: 'ms' })
    ).not.toThrow();
  });

  it('metric appears in subsequent performance report', () => {
    performanceMonitor.recordMetric({ name: 'api_response_time', value: 100, unit: 'ms' });
    const report = performanceMonitor.generatePerformanceReport(60);
    const found = report.metrics.find(m => m.name === 'api_response_time');
    expect(found).toBeDefined();
    expect(found?.value).toBe(100);
  });

  it('trims metrics array to 1000 entries', () => {
    for (let i = 0; i < 1010; i++) {
      performanceMonitor.recordMetric({ name: 'test_metric', value: i, unit: 'count' });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((performanceMonitor as any).metrics.length).toBe(1000);
  });

  it('records multiple different metrics', () => {
    performanceMonitor.recordMetric({ name: 'page_load_time', value: 1500, unit: 'ms' });
    performanceMonitor.recordMetric({ name: 'bundle_size', value: 500000, unit: 'bytes' });
    const report = performanceMonitor.generatePerformanceReport(60);
    const names = report.metrics.map(m => m.name);
    expect(names).toContain('page_load_time');
    expect(names).toContain('bundle_size');
  });

  it('adds a timestamp to each metric', () => {
    performanceMonitor.recordMetric({ name: 'test', value: 1, unit: 'ms' });
    const report = performanceMonitor.generatePerformanceReport(60);
    expect(report.metrics[0].timestamp).toBeDefined();
  });
});

// ------------------------------------------------------------------ generatePerformanceReport
describe('performanceMonitor.generatePerformanceReport', () => {
  it('returns a report with timeframe string', () => {
    const report = performanceMonitor.generatePerformanceReport(30);
    expect(report.timeframe).toBe('Last 30 minutes');
  });

  it('returns empty metrics array when no metrics recorded', () => {
    const report = performanceMonitor.generatePerformanceReport(60);
    expect(report.metrics).toEqual([]);
  });

  it('detects budget violations for page_load_time > 3000ms', () => {
    performanceMonitor.recordMetric({ name: 'page_load_time', value: 5000, unit: 'ms' });
    const report = performanceMonitor.generatePerformanceReport(60);
    const violation = report.budgetViolations.find(v => v.metric === 'page_load_time');
    expect(violation).toBeDefined();
    expect(violation?.actual).toBeGreaterThan(violation?.budget ?? Infinity);
  });

  it('generates recommendations for budget violations', () => {
    performanceMonitor.recordMetric({ name: 'page_load_time', value: 9000, unit: 'ms' });
    const report = performanceMonitor.generatePerformanceReport(60);
    expect(report.recommendations.length).toBeGreaterThan(0);
  });

  it('excludes metrics outside the timeframe', () => {
    // Record a metric with a past timestamp by manipulating metrics array
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (performanceMonitor as any).metrics.push({
      name: 'old_metric',
      value: 1,
      unit: 'ms',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2h ago
    });
    const report = performanceMonitor.generatePerformanceReport(60); // last 60min
    const found = report.metrics.find(m => m.name === 'old_metric');
    expect(found).toBeUndefined();
  });

  it('returns deduplicated recommendations', () => {
    // Two violations of the same type should yield one recommendation
    performanceMonitor.recordMetric({ name: 'page_load_time', value: 5000, unit: 'ms' });
    performanceMonitor.recordMetric({ name: 'page_load_time', value: 7000, unit: 'ms' });
    const report = performanceMonitor.generatePerformanceReport(60);
    const unique = new Set(report.recommendations);
    expect(unique.size).toBe(report.recommendations.length);
  });
});

// ------------------------------------------------------------------ getPerformanceSummary
describe('performanceMonitor.getPerformanceSummary', () => {
  it('returns a summary with status, score, and keyMetrics', () => {
    const summary = performanceMonitor.getPerformanceSummary();
    expect(summary).toHaveProperty('status');
    expect(summary).toHaveProperty('score');
    expect(summary).toHaveProperty('keyMetrics');
  });

  it('status is "good" with no metrics recorded', () => {
    const summary = performanceMonitor.getPerformanceSummary();
    expect(summary.status).toBe('good');
    expect(summary.score).toBe(100);
  });

  it('score decreases when budget violations exist', () => {
    performanceMonitor.recordMetric({ name: 'page_load_time', value: 9000, unit: 'ms' });
    const summary = performanceMonitor.getPerformanceSummary();
    expect(summary.score).toBeLessThan(100);
  });

  it('score is never negative', () => {
    for (let i = 0; i < 20; i++) {
      performanceMonitor.recordMetric({ name: 'page_load_time', value: 99999, unit: 'ms' });
      performanceMonitor.recordMetric({ name: 'first_contentful_paint', value: 99999, unit: 'ms' });
      performanceMonitor.recordMetric({ name: 'api_response_time', value: 99999, unit: 'ms' });
    }
    const summary = performanceMonitor.getPerformanceSummary();
    expect(summary.score).toBeGreaterThanOrEqual(0);
  });
});

// ------------------------------------------------------------------ stopMonitoring
describe('performanceMonitor.stopMonitoring', () => {
  it('does not throw', () => {
    expect(() => performanceMonitor.stopMonitoring()).not.toThrow();
  });

  it('sets isMonitoring to false', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (performanceMonitor as any).isMonitoring = true;
    performanceMonitor.stopMonitoring();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((performanceMonitor as any).isMonitoring).toBe(false);
  });
});
