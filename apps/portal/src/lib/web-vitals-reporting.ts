/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * Core Web Vitals thresholds and rating.
 *
 * The beacon that sent metrics to an analytics endpoint and the
 * `initWebVitals` initializer were removed (LB-26 / OWNER-TELEMETRY-001,
 * Option A: no browser performance telemetry). Only the pure helpers remain.
 */

import type { Metric } from 'web-vitals';
import { prodConsole } from "@/lib/production-logger";


/**
 * Get Web Vitals thresholds
 */
export const webVitalsThresholds = {
  // Cumulative Layout Shift
  CLS: {
    good: 0.1,
    needsImprovement: 0.25,
  },
  // First Input Delay
  FID: {
    good: 100,
    needsImprovement: 300,
  },
  // Largest Contentful Paint
  LCP: {
    good: 2500,
    needsImprovement: 4000,
  },
  // First Contentful Paint
  FCP: {
    good: 1800,
    needsImprovement: 3000,
  },
  // Interaction to Next Paint
  INP: {
    good: 200,
    needsImprovement: 500,
  },
  // Time to First Byte
  TTFB: {
    good: 800,
    needsImprovement: 1800,
  },
} as const;

/**
 * Rate a metric value
 */
export function rateMetric(
  metricName: keyof typeof webVitalsThresholds,
  value: number
): 'good' | 'needs-improvement' | 'poor' {
  const thresholds = webVitalsThresholds[metricName];

  if (value <= thresholds.good) {
    return 'good';
  } else if (value <= thresholds.needsImprovement) {
    return 'needs-improvement';
  } else {
    return 'poor';
  }
}

/**
 * Log Web Vitals to console in development
 */
export function logWebVitals(metric: Metric) {
  if (import.meta.env.DEV) {
    prodConsole.warn('[Web Vitals]', {
      name: metric.name,
      value: metric.value,
      rating: metric.rating,
      delta: metric.delta,
    });
  }
}

