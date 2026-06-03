/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * Core Web Vitals Reporting
 * Monitors and reports performance metrics to analytics
 */

import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from 'web-vitals';
import { prodConsole } from "@/lib/production-logger";

interface WebVitalsReport {
  name: string;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  delta: number;
  id: string;
  navigationType: string;
}

/**
 * Send Web Vitals to analytics endpoint
 * Falls back to console logging if endpoint not available
 */
function sendToAnalytics(metric: Metric) {
  const body: WebVitalsReport = {
    name: metric.name,
    value: metric.value,
    rating: metric.rating,
    delta: metric.delta,
    id: metric.id,
    navigationType: metric.navigationType,
  };

  // Check if analytics endpoint is available
  const hasAnalyticsEndpoint = import.meta.env.VITE_ANALYTICS_ENDPOINT;

  if (!hasAnalyticsEndpoint) {
    // No endpoint configured - log to console in dev only
    if (import.meta.env.DEV) {
      prodConsole.warn('[Web Vitals]', body);
    }
    return;
  }

  // Send to analytics endpoint
  const endpoint = hasAnalyticsEndpoint || '/api/analytics/web-vitals';

  if (navigator.sendBeacon) {
    const blob = new Blob([JSON.stringify(body)], { type: 'application/json' });
    navigator.sendBeacon(endpoint, blob);
  } else {
    fetch(endpoint, {
      body: JSON.stringify(body),
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
    }).catch(() => {
      // Silently fail - analytics shouldn't break the app
    });
  }
}

/**
 * Initialize Web Vitals monitoring
 */
export function initWebVitals() {
  try {
    // Core Web Vitals
    onCLS(sendToAnalytics);  // Cumulative Layout Shift
    // onFID(sendToAnalytics);  // First Input Delay (deprecated but still useful)
    onLCP(sendToAnalytics);  // Largest Contentful Paint

    // Additional metrics
    onFCP(sendToAnalytics);  // First Contentful Paint
    onINP(sendToAnalytics);  // Interaction to Next Paint (replaces FID)
    onTTFB(sendToAnalytics); // Time to First Byte
  } catch (error) {
    prodConsole.error('Failed to initialize Web Vitals:', error);
  }
}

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

