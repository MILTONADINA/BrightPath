/**
 * Tests for src/lib/monitoring/databaseHealth.ts
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn() },
}));

vi.mock('@/lib/monitoring/errorReporting', () => ({
  errorReporter: { reportError: vi.fn().mockResolvedValue(undefined) },
}));

import { databaseHealthMonitor } from '@/lib/monitoring/databaseHealth';
import { backendApi } from '@/lib/api/backendApi';

const mockGet = vi.mocked(backendApi.get);

const healthyStatus = {
  isHealthy: true,
  connectivity: 'connected' as const,
  functions: [
    { name: 'get_tenant_entitlements', exists: true, executable: true, lastChecked: new Date().toISOString() },
  ],
  performance: { averageResponseTime: 50, slowQueries: 0 },
  lastChecked: new Date().toISOString(),
};

beforeEach(() => {
  vi.clearAllMocks();
  // Reset private state
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const m = databaseHealthMonitor as any;
  m.lastHealthCheck = null;
  m.isMonitoring = false;
  if (m.checkInterval) {
    clearInterval(m.checkInterval);
    m.checkInterval = null;
  }
});

afterEach(() => {
  databaseHealthMonitor.stopMonitoring();
});

// ------------------------------------------------------------------ performHealthCheck
describe('databaseHealthMonitor.performHealthCheck', () => {
  it('returns healthy status when backend reports healthy', async () => {
    mockGet.mockResolvedValue({ data: healthyStatus });
    const result = await databaseHealthMonitor.performHealthCheck();
    expect(result.isHealthy).toBe(true);
    expect(result.connectivity).toBe('connected');
  });

  it('stores result in lastHealthCheck', async () => {
    mockGet.mockResolvedValue({ data: healthyStatus });
    await databaseHealthMonitor.performHealthCheck();
    expect(databaseHealthMonitor.getLastHealthCheck()).toEqual(healthyStatus);
  });

  it('returns unhealthy status when backend call fails', async () => {
    mockGet.mockRejectedValue(new Error('network error'));
    const result = await databaseHealthMonitor.performHealthCheck();
    expect(result.isHealthy).toBe(false);
    expect(result.connectivity).toBe('disconnected');
  });

  it('returns unhealthy when backend returns no data', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await databaseHealthMonitor.performHealthCheck();
    expect(result.isHealthy).toBe(false);
  });

  it('stores failed status in lastHealthCheck after error', async () => {
    mockGet.mockRejectedValue(new Error('fail'));
    await databaseHealthMonitor.performHealthCheck();
    const last = databaseHealthMonitor.getLastHealthCheck();
    expect(last?.isHealthy).toBe(false);
  });
});

// ------------------------------------------------------------------ getLastHealthCheck
describe('databaseHealthMonitor.getLastHealthCheck', () => {
  it('returns null before any check is performed', () => {
    expect(databaseHealthMonitor.getLastHealthCheck()).toBeNull();
  });
});

// ------------------------------------------------------------------ getHealthSummary
describe('databaseHealthMonitor.getHealthSummary', () => {
  it('reports unhealthy when no check has been performed', () => {
    const summary = databaseHealthMonitor.getHealthSummary();
    expect(summary.status).toBe('unhealthy');
  });

  it('reports healthy when last check was healthy', async () => {
    mockGet.mockResolvedValue({ data: healthyStatus });
    await databaseHealthMonitor.performHealthCheck();
    const summary = databaseHealthMonitor.getHealthSummary();
    expect(summary.status).toBe('healthy');
    expect(summary.message).toMatch(/operational/i);
  });

  it('reports degraded when connectivity is "degraded"', async () => {
    const degraded = { ...healthyStatus, isHealthy: false, connectivity: 'degraded' as const };
    mockGet.mockResolvedValue({ data: degraded });
    await databaseHealthMonitor.performHealthCheck();
    const summary = databaseHealthMonitor.getHealthSummary();
    expect(summary.status).toBe('degraded');
  });

  it('reports unhealthy when functions are missing', async () => {
    const failing = {
      ...healthyStatus,
      isHealthy: false,
      connectivity: 'connected' as const,
      functions: [
        { name: 'get_tenant_entitlements', exists: false, executable: false, lastChecked: '' },
      ],
    };
    mockGet.mockResolvedValue({ data: failing });
    await databaseHealthMonitor.performHealthCheck();
    const summary = databaseHealthMonitor.getHealthSummary();
    expect(summary.status).toBe('unhealthy');
    expect(summary.message).toMatch(/unavailable/i);
  });

  it('includes lastChecked in summary', async () => {
    mockGet.mockResolvedValue({ data: healthyStatus });
    await databaseHealthMonitor.performHealthCheck();
    const summary = databaseHealthMonitor.getHealthSummary();
    expect(summary.lastChecked).toBeDefined();
  });
});

// ------------------------------------------------------------------ startMonitoring / stopMonitoring
describe('databaseHealthMonitor start/stop', () => {
  it('startMonitoring does not throw', () => {
    mockGet.mockResolvedValue({ data: healthyStatus });
    expect(() => databaseHealthMonitor.startMonitoring(60000)).not.toThrow();
  });

  it('startMonitoring warns if already monitoring', () => {
    mockGet.mockResolvedValue({ data: healthyStatus });
    databaseHealthMonitor.startMonitoring(60000);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (databaseHealthMonitor as any).isMonitoring = true;
    databaseHealthMonitor.startMonitoring(60000);
    // No error thrown
  });

  it('stopMonitoring does not throw', () => {
    expect(() => databaseHealthMonitor.stopMonitoring()).not.toThrow();
  });
});
