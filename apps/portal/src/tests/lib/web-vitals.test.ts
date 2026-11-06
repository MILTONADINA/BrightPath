import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock the logger before importing web-vitals
vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

// Mock the web-vitals library
const mockOnCLS = vi.fn();
const mockOnINP = vi.fn();
const mockOnLCP = vi.fn();
const mockOnFCP = vi.fn();
const mockOnTTFB = vi.fn();

vi.mock('web-vitals', () => ({
  onCLS: mockOnCLS,
  onINP: mockOnINP,
  onLCP: mockOnLCP,
  onFCP: mockOnFCP,
  onTTFB: mockOnTTFB,
}));

import { initWebVitals, reportCustomMetric, measureTiming } from '@/lib/web-vitals';

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('initWebVitals()', () => {
  it('does not throw in a window environment', async () => {
    await expect(initWebVitals()).resolves.not.toThrow();
  });

  it('registers handlers for all 5 core web vitals', async () => {
    await initWebVitals();
    expect(mockOnCLS).toHaveBeenCalledOnce();
    expect(mockOnINP).toHaveBeenCalledOnce();
    expect(mockOnLCP).toHaveBeenCalledOnce();
    expect(mockOnFCP).toHaveBeenCalledOnce();
    expect(mockOnTTFB).toHaveBeenCalledOnce();
  });

  it('each vital handler receives a callback function', async () => {
    await initWebVitals();
    [mockOnCLS, mockOnINP, mockOnLCP, mockOnFCP, mockOnTTFB].forEach((mock) => {
      const [callback] = mock.mock.calls[0];
      expect(typeof callback).toBe('function');
    });
  });

  it('CLS callback calls logger with metric info', async () => {
    const { logger } = await import('@/lib/logger');
    await initWebVitals();

    // Simulate CLS metric being reported
    const clsCallback = mockOnCLS.mock.calls[0][0];
    clsCallback({ name: 'CLS', value: 0.05, delta: 0.05, id: 'cls-1', navigationType: 'navigate' });

    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('CLS'),
      expect.objectContaining({ metric: 'CLS' })
    );
  });

  it('LCP callback logs with metric name LCP', async () => {
    const { logger } = await import('@/lib/logger');
    await initWebVitals();

    const lcpCallback = mockOnLCP.mock.calls[0][0];
    lcpCallback({ name: 'LCP', value: 2000, delta: 2000, id: 'lcp-1', navigationType: 'navigate' });

    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('LCP'),
      expect.anything()
    );
  });
});

describe('reportCustomMetric()', () => {
  it('does not throw when called', () => {
    expect(() => reportCustomMetric('CustomLoad', 500)).not.toThrow();
  });

  it('calls logger.info with metric name', async () => {
    const { logger } = await import('@/lib/logger');
    reportCustomMetric('MyMetric', 123);
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('MyMetric'),
      expect.objectContaining({ metric: 'MyMetric', value: 123 })
    );
  });
});

describe('measureTiming()', () => {
  it('does not throw when performance.measure succeeds', () => {
    const mockMeasure = vi.fn(() => ({ duration: 150, name: 'test', startTime: 0, toJSON: vi.fn(), entryType: 'measure' }));
    vi.stubGlobal('window', { performance: { measure: mockMeasure } });

    expect(() => measureTiming('TestMeasure', 'start')).not.toThrow();

    vi.unstubAllGlobals();
  });

  it('does not throw when performance.measure fails', () => {
    const mockMeasure = vi.fn(() => { throw new Error('Mark not found'); });
    vi.stubGlobal('window', { performance: { measure: mockMeasure } });

    expect(() => measureTiming('TestMeasure', 'missing-mark')).not.toThrow();

    vi.unstubAllGlobals();
  });

  it('is a no-op when window is undefined', () => {
    vi.stubGlobal('window', undefined);
    expect(() => measureTiming('TestMeasure', 'start')).not.toThrow();
    vi.unstubAllGlobals();
  });
});

describe('rating thresholds (via CLS callback)', () => {
  it('rates CLS <= 0.1 as "good"', async () => {
    const { logger } = await import('@/lib/logger');
    await initWebVitals();
    const clsCb = mockOnCLS.mock.calls[0][0];
    clsCb({ name: 'CLS', value: 0.05, delta: 0.05, id: 'cls-1', navigationType: 'navigate' });
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('good'),
      expect.anything()
    );
  });

  it('rates LCP > 4000ms as "poor"', async () => {
    const { logger } = await import('@/lib/logger');
    await initWebVitals();
    const lcpCb = mockOnLCP.mock.calls[0][0];
    lcpCb({ name: 'LCP', value: 5000, delta: 5000, id: 'lcp-1', navigationType: 'navigate' });
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('poor'),
      expect.anything()
    );
  });

  it('rates INP 200-500ms as "needs-improvement"', async () => {
    const { logger } = await import('@/lib/logger');
    await initWebVitals();
    const inpCb = mockOnINP.mock.calls[0][0];
    inpCb({ name: 'INP', value: 300, delta: 300, id: 'inp-1', navigationType: 'navigate' });
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('needs-improvement'),
      expect.anything()
    );
  });
});
