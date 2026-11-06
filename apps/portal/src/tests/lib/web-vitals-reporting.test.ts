/**
 * Tests for web-vitals-reporting utilities
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock web-vitals module
vi.mock('web-vitals', () => ({
  onCLS: vi.fn(),
  onFCP: vi.fn(),
  onINP: vi.fn(),
  onLCP: vi.fn(),
  onTTFB: vi.fn(),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { initWebVitals, webVitalsThresholds, rateMetric, logWebVitals } from '@/lib/web-vitals-reporting';
import { prodConsole } from '@/lib/production-logger';
import { onCLS, onFCP, onINP, onLCP, onTTFB } from 'web-vitals';

const mockOnCLS = vi.mocked(onCLS);
const mockOnFCP = vi.mocked(onFCP);
const mockOnINP = vi.mocked(onINP);
const mockOnLCP = vi.mocked(onLCP);
const mockOnTTFB = vi.mocked(onTTFB);

describe('web-vitals-reporting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('webVitalsThresholds', () => {
    it('has thresholds for CLS', () => {
      expect(webVitalsThresholds.CLS.good).toBe(0.1);
      expect(webVitalsThresholds.CLS.needsImprovement).toBe(0.25);
    });

    it('has thresholds for FID', () => {
      expect(webVitalsThresholds.FID.good).toBe(100);
      expect(webVitalsThresholds.FID.needsImprovement).toBe(300);
    });

    it('has thresholds for LCP', () => {
      expect(webVitalsThresholds.LCP.good).toBe(2500);
      expect(webVitalsThresholds.LCP.needsImprovement).toBe(4000);
    });

    it('has thresholds for FCP', () => {
      expect(webVitalsThresholds.FCP.good).toBe(1800);
      expect(webVitalsThresholds.FCP.needsImprovement).toBe(3000);
    });

    it('has thresholds for INP', () => {
      expect(webVitalsThresholds.INP.good).toBe(200);
      expect(webVitalsThresholds.INP.needsImprovement).toBe(500);
    });

    it('has thresholds for TTFB', () => {
      expect(webVitalsThresholds.TTFB.good).toBe(800);
      expect(webVitalsThresholds.TTFB.needsImprovement).toBe(1800);
    });
  });

  describe('rateMetric', () => {
    it('rates CLS as good when below threshold', () => {
      expect(rateMetric('CLS', 0.05)).toBe('good');
    });

    it('rates CLS as needs-improvement when between thresholds', () => {
      expect(rateMetric('CLS', 0.15)).toBe('needs-improvement');
    });

    it('rates CLS as poor when above threshold', () => {
      expect(rateMetric('CLS', 0.3)).toBe('poor');
    });

    it('rates LCP as good at boundary', () => {
      expect(rateMetric('LCP', 2500)).toBe('good');
    });

    it('rates LCP as needs-improvement at boundary', () => {
      expect(rateMetric('LCP', 4000)).toBe('needs-improvement');
    });

    it('rates LCP as poor above threshold', () => {
      expect(rateMetric('LCP', 5000)).toBe('poor');
    });

    it('rates FID correctly', () => {
      expect(rateMetric('FID', 50)).toBe('good');
      expect(rateMetric('FID', 200)).toBe('needs-improvement');
      expect(rateMetric('FID', 400)).toBe('poor');
    });

    it('rates FCP correctly', () => {
      expect(rateMetric('FCP', 1000)).toBe('good');
      expect(rateMetric('FCP', 2500)).toBe('needs-improvement');
      expect(rateMetric('FCP', 3500)).toBe('poor');
    });

    it('rates INP correctly', () => {
      expect(rateMetric('INP', 100)).toBe('good');
      expect(rateMetric('INP', 300)).toBe('needs-improvement');
      expect(rateMetric('INP', 600)).toBe('poor');
    });

    it('rates TTFB correctly', () => {
      expect(rateMetric('TTFB', 500)).toBe('good');
      expect(rateMetric('TTFB', 1000)).toBe('needs-improvement');
      expect(rateMetric('TTFB', 2000)).toBe('poor');
    });
  });

  describe('initWebVitals', () => {
    it('registers callbacks for all web vitals', () => {
      initWebVitals();
      expect(mockOnCLS).toHaveBeenCalledTimes(1);
      expect(mockOnLCP).toHaveBeenCalledTimes(1);
      expect(mockOnFCP).toHaveBeenCalledTimes(1);
      expect(mockOnINP).toHaveBeenCalledTimes(1);
      expect(mockOnTTFB).toHaveBeenCalledTimes(1);
    });

    it('passes callback functions to each metric', () => {
      initWebVitals();
      expect(typeof mockOnCLS.mock.calls[0][0]).toBe('function');
      expect(typeof mockOnLCP.mock.calls[0][0]).toBe('function');
    });

    it('handles errors gracefully', () => {
      mockOnCLS.mockImplementationOnce(() => { throw new Error('fail'); });
      expect(() => initWebVitals()).not.toThrow();
      expect(prodConsole.error).toHaveBeenCalled();
    });
  });

  describe('logWebVitals', () => {
    it('logs metric info in dev mode', () => {
      const metric = {
        name: 'CLS' as const,
        value: 0.05,
        rating: 'good' as const,
        delta: 0.01,
        id: 'v1-123',
        navigationType: 'navigate' as const,
        entries: [],
      };
      logWebVitals(metric);
      // DEV mode is true in test environment
      expect(prodConsole.warn).toHaveBeenCalledWith('[Web Vitals]', {
        name: 'CLS',
        value: 0.05,
        rating: 'good',
        delta: 0.01,
      });
    });
  });

  describe('sendToAnalytics (via initWebVitals callback)', () => {
    it('calls the analytics callback with metric data', () => {
      initWebVitals();
      // The callback passed to onCLS is sendToAnalytics
      const sendToAnalytics = mockOnCLS.mock.calls[0][0];
      expect(typeof sendToAnalytics).toBe('function');

      // It should not throw when called
      const metric = {
        name: 'CLS' as const,
        value: 0.05,
        rating: 'good' as const,
        delta: 0.01,
        id: 'v1-123',
        navigationType: 'navigate' as const,
        entries: [],
      };
      expect(() => sendToAnalytics(metric)).not.toThrow();
    });
  });
});
