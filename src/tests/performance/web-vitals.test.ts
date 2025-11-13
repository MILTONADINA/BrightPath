import { describe, it, expect } from 'vitest';
import { rateMetric, webVitalsThresholds } from '@/lib/web-vitals-reporting';

describe('Core Web Vitals Monitoring', () => {
  describe('Metric Rating', () => {
    it('should rate CLS as good when <= 0.1', () => {
      expect(rateMetric('CLS', 0.05)).toBe('good');
      expect(rateMetric('CLS', 0.1)).toBe('good');
    });

    it('should rate CLS as needs-improvement when 0.1 < value <= 0.25', () => {
      expect(rateMetric('CLS', 0.15)).toBe('needs-improvement');
      expect(rateMetric('CLS', 0.25)).toBe('needs-improvement');
    });

    it('should rate CLS as poor when > 0.25', () => {
      expect(rateMetric('CLS', 0.3)).toBe('poor');
      expect(rateMetric('CLS', 0.5)).toBe('poor');
    });

    it('should rate LCP as good when <= 2500ms', () => {
      expect(rateMetric('LCP', 2000)).toBe('good');
      expect(rateMetric('LCP', 2500)).toBe('good');
    });

    it('should rate LCP as needs-improvement when 2500ms < value <= 4000ms', () => {
      expect(rateMetric('LCP', 3000)).toBe('needs-improvement');
      expect(rateMetric('LCP', 4000)).toBe('needs-improvement');
    });

    it('should rate LCP as poor when > 4000ms', () => {
      expect(rateMetric('LCP', 5000)).toBe('poor');
    });

    it('should rate FID as good when <= 100ms', () => {
      expect(rateMetric('FID', 50)).toBe('good');
      expect(rateMetric('FID', 100)).toBe('good');
    });

    it('should rate INP as good when <= 200ms', () => {
      expect(rateMetric('INP', 150)).toBe('good');
      expect(rateMetric('INP', 200)).toBe('good');
    });

    it('should rate TTFB as good when <= 800ms', () => {
      expect(rateMetric('TTFB', 500)).toBe('good');
      expect(rateMetric('TTFB', 800)).toBe('good');
    });
  });

  describe('Thresholds Configuration', () => {
    it('should have correct CLS thresholds', () => {
      expect(webVitalsThresholds.CLS.good).toBe(0.1);
      expect(webVitalsThresholds.CLS.needsImprovement).toBe(0.25);
    });

    it('should have correct LCP thresholds', () => {
      expect(webVitalsThresholds.LCP.good).toBe(2500);
      expect(webVitalsThresholds.LCP.needsImprovement).toBe(4000);
    });

    it('should have correct FID thresholds', () => {
      expect(webVitalsThresholds.FID.good).toBe(100);
      expect(webVitalsThresholds.FID.needsImprovement).toBe(300);
    });

    it('should have correct INP thresholds', () => {
      expect(webVitalsThresholds.INP.good).toBe(200);
      expect(webVitalsThresholds.INP.needsImprovement).toBe(500);
    });
  });

  describe('Performance Budgets', () => {
    it('should enforce performance budgets', () => {
      const budgets = {
        LCP: 2500,  // Target: Good
        FID: 100,   // Target: Good
        CLS: 0.1,   // Target: Good
        INP: 200,   // Target: Good
        TTFB: 800,  // Target: Good
      };

      expect(budgets.LCP).toBeLessThanOrEqual(webVitalsThresholds.LCP.good);
      expect(budgets.FID).toBeLessThanOrEqual(webVitalsThresholds.FID.good);
      expect(budgets.CLS).toBeLessThanOrEqual(webVitalsThresholds.CLS.good);
      expect(budgets.INP).toBeLessThanOrEqual(webVitalsThresholds.INP.good);
      expect(budgets.TTFB).toBeLessThanOrEqual(webVitalsThresholds.TTFB.good);
    });
  });
});

