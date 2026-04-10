/**
 * Tests for src/lib/monitoring.ts
 * MonitoringService singleton + MONITORING_PROVIDERS constant
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock production-logger (used via dynamic import inside the module)
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), log: vi.fn(), error: vi.fn() },
}));

import { monitoring, MONITORING_PROVIDERS } from '@/lib/monitoring';

beforeEach(() => {
  vi.clearAllMocks();
  // Reset private state between tests by casting to any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const m = monitoring as any;
  m.initialized = false;
  m.config = null;
});

// ------------------------------------------------------------------ MONITORING_PROVIDERS
describe('MONITORING_PROVIDERS', () => {
  it('is a non-empty array', () => {
    expect(Array.isArray(MONITORING_PROVIDERS)).toBe(true);
    expect(MONITORING_PROVIDERS.length).toBeGreaterThan(0);
  });

  it('contains a "none" (disabled) entry', () => {
    const none = MONITORING_PROVIDERS.find(p => p.value === 'none');
    expect(none).toBeDefined();
  });

  it('contains sentry entry', () => {
    const sentry = MONITORING_PROVIDERS.find(p => p.value === 'sentry');
    expect(sentry).toBeDefined();
  });

  it('contains logrocket entry', () => {
    const lr = MONITORING_PROVIDERS.find(p => p.value === 'logrocket');
    expect(lr).toBeDefined();
  });

  it('contains datadog entry', () => {
    const dd = MONITORING_PROVIDERS.find(p => p.value === 'datadog');
    expect(dd).toBeDefined();
  });

  it('contains bugsnag entry', () => {
    const bs = MONITORING_PROVIDERS.find(p => p.value === 'bugsnag');
    expect(bs).toBeDefined();
  });

  it('every entry has a value and label', () => {
    for (const p of MONITORING_PROVIDERS) {
      expect(typeof p.value).toBe('string');
      expect(typeof p.label).toBe('string');
    }
  });
});

// ------------------------------------------------------------------ initialize (none / no DSN)
describe('MonitoringService.initialize', () => {
  it('does not throw when provider is "none"', async () => {
    await expect(
      monitoring.initialize({ provider: 'none' })
    ).resolves.toBeUndefined();
  });

  it('does not throw when DSN is absent', async () => {
    await expect(
      monitoring.initialize({ provider: 'sentry' })
    ).resolves.toBeUndefined();
  });

  it('skips double-initialization (second call is a no-op)', async () => {
    await monitoring.initialize({ provider: 'none' });
    const { prodConsole } = await import('@/lib/production-logger');
    // Force initialized flag to true and call again
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (monitoring as any).initialized = true;
    await monitoring.initialize({ provider: 'none' });
    expect(prodConsole.warn).toHaveBeenCalledWith('Monitoring already initialized');
  });
});

// ------------------------------------------------------------------ captureError (not initialized)
describe('MonitoringService.captureError', () => {
  it('does not throw when not initialized', () => {
    expect(() =>
      monitoring.captureError(new Error('test'), { tags: { x: '1' } })
    ).not.toThrow();
  });

  it('does not throw when provider is "none" after init', async () => {
    await monitoring.initialize({ provider: 'none' });
    expect(() =>
      monitoring.captureError(new Error('test'))
    ).not.toThrow();
  });
});

// ------------------------------------------------------------------ setUser (not initialized)
describe('MonitoringService.setUser', () => {
  it('does not throw when not initialized', () => {
    expect(() =>
      monitoring.setUser({ id: 'u1', email: 'u@test.com' })
    ).not.toThrow();
  });
});

// ------------------------------------------------------------------ trackEvent (not initialized)
describe('MonitoringService.trackEvent', () => {
  it('does not throw when not initialized', () => {
    expect(() =>
      monitoring.trackEvent('page_view', { path: '/dashboard' })
    ).not.toThrow();
  });

  it('accepts events with no properties', () => {
    expect(() => monitoring.trackEvent('signup')).not.toThrow();
  });
});
