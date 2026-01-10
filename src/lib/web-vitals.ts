/**
 * Web Vitals Monitoring
 * Tracks Core Web Vitals and sends to analytics
 *
 * Metrics tracked:
 * - LCP (Largest Contentful Paint) - Loading performance
 * - FID (First Input Delay) - Interactivity
 * - CLS (Cumulative Layout Shift) - Visual stability
 * - FCP (First Contentful Paint) - Initial render
 * - TTFB (Time to First Byte) - Server response time
 */

import { logger } from './logger';

interface WebVitalMetric {
  name: string;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  delta: number;
  id: string;
  navigationType?: string;
}

/**
 * Send metric to analytics
 */
function sendToAnalytics(metric: WebVitalMetric) {
  // Log to console in development
  if (import.meta.env.DEV) {
    // Console logging removed for production safety
  }

  // Send to Sentry for performance monitoring
  if (typeof window !== 'undefined' && 'Sentry' in window) {
    const Sentry = (window as { Sentry?: { setMeasurement?: (name: string, value: number, options?: { unit?: string }) => void; captureMessage?: (message: string, options?: { level?: string; tags?: Record<string, string>; extra?: Record<string, unknown> }) => void } }).Sentry;
    if (!Sentry) return;

    // Use Sentry's performance API for better tracking
    if (Sentry.setMeasurement) {
      Sentry.setMeasurement(metric.name, metric.value, {
        unit: metric.name === 'CLS' ? undefined : 'millisecond',
      });
    }

    // Capture as transaction with performance data
    if (metric.rating === 'poor') {
      // Only send poor metrics to Sentry to reduce noise
      Sentry.captureMessage(`Poor Web Vital: ${metric.name}`, {
        level: 'warning',
        tags: {
          metric_name: metric.name,
          metric_rating: metric.rating,
          web_vital: true,
        },
        extra: {
          value: metric.value,
          delta: metric.delta,
          id: metric.id,
          navigationType: metric.navigationType,
        },
      });
    }
  }

  // Log to database for historical tracking
  logger.info(`Web Vital - ${metric.name}: ${metric.value}ms (${metric.rating})`, {
    metric: metric.name,
    value: metric.value,
    rating: metric.rating,
    id: metric.id,
  });

  // Send to Google Analytics if available
  if (typeof window !== 'undefined' && 'gtag' in window) {
    const gtag = (window as { gtag?: (command: string, eventName: string, params?: Record<string, unknown>) => void }).gtag;
    if (gtag) {
      gtag('event', metric.name, {
        event_category: 'Web Vitals',
        value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value),
        event_label: metric.id,
        non_interaction: true,
      });
    }
  }
}

/**
 * Get rating for a metric
 */
function getRating(name: string, value: number): 'good' | 'needs-improvement' | 'poor' {
  switch (name) {
    case 'LCP':
      return value <= 2500 ? 'good' : value <= 4000 ? 'needs-improvement' : 'poor';
    case 'FID':
      return value <= 100 ? 'good' : value <= 300 ? 'needs-improvement' : 'poor';
    case 'CLS':
      return value <= 0.1 ? 'good' : value <= 0.25 ? 'needs-improvement' : 'poor';
    case 'FCP':
      return value <= 1800 ? 'good' : value <= 3000 ? 'needs-improvement' : 'poor';
    case 'TTFB':
      return value <= 800 ? 'good' : value <= 1800 ? 'needs-improvement' : 'poor';
    default:
      return 'needs-improvement';
  }
}

/**
 * Initialize Web Vitals monitoring
 */
export async function initWebVitals() {
  // Only run in browser
  if (typeof window === 'undefined') return;

  try {
    // Dynamically import web-vitals library
    // Using dynamic import to avoid bundling issues and reduce initial bundle size
    const webVitalsModule = await import('web-vitals');
    const { onCLS, onFID, onLCP, onFCP, onTTFB } = webVitalsModule;

    // Track Cumulative Layout Shift
    onCLS((metric) => {
      sendToAnalytics({
        name: 'CLS',
        value: metric.value,
        rating: getRating('CLS', metric.value),
        delta: metric.delta,
        id: metric.id,
        navigationType: metric.navigationType,
      });
    });

    // Track First Input Delay
    onFID((metric) => {
      sendToAnalytics({
        name: 'FID',
        value: metric.value,
        rating: getRating('FID', metric.value),
        delta: metric.delta,
        id: metric.id,
        navigationType: metric.navigationType,
      });
    });

    // Track Largest Contentful Paint
    onLCP((metric) => {
      sendToAnalytics({
        name: 'LCP',
        value: metric.value,
        rating: getRating('LCP', metric.value),
        delta: metric.delta,
        id: metric.id,
        navigationType: metric.navigationType,
      });
    });

    // Track First Contentful Paint
    onFCP((metric) => {
      sendToAnalytics({
        name: 'FCP',
        value: metric.value,
        rating: getRating('FCP', metric.value),
        delta: metric.delta,
        id: metric.id,
        navigationType: metric.navigationType,
      });
    });

    // Track Time to First Byte
    onTTFB((metric) => {
      sendToAnalytics({
        name: 'TTFB',
        value: metric.value,
        rating: getRating('TTFB', metric.value),
        delta: metric.delta,
        id: metric.id,
        navigationType: metric.navigationType,
      });
    });

    if (import.meta.env.DEV) {
      // Console logging removed
    }
  } catch (error) {
    // If web-vitals library fails to load, just log and continue
    if (import.meta.env.DEV) {
      console.warn('[Web Vitals] Failed to initialize:', error);
    } else {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.warn('[Web Vitals] Failed to initialize:', error);
      }).catch((e) => { if (import.meta.env.DEV) console.warn('[Web Vitals] Logger import failed:', e); });
    }
  }
}

/**
 * Report custom performance metric
 */
export function reportCustomMetric(name: string, value: number) {
  sendToAnalytics({
    name,
    value,
    rating: 'good',
    delta: value,
    id: `custom-${Date.now()}`,
  });
}

/**
 * Measure and report custom timing
 */
export function measureTiming(name: string, startMark: string, endMark?: string) {
  if (typeof window === 'undefined' || !window.performance) return;

  try {
    const measure = window.performance.measure(name, startMark, endMark);
    reportCustomMetric(name, measure.duration);
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn(`[Web Vitals] Failed to measure ${name}:`, error);
    } else {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.warn(`[Web Vitals] Failed to measure ${name}:`, error);
      }).catch((e) => { if (import.meta.env.DEV) console.warn('[Web Vitals] Logger import failed:', e); });
    }
  }
}

