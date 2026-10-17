import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// R72-17: the deep probe now hits the REAL GET /health/database/connectivity
// ({ connected }), not the non-existent /health/db. Mock by URL so both the
// basic liveness (/health) and the deep connectivity probe resolve correctly.
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockImplementation((url: string) =>
      Promise.resolve(
        typeof url === 'string' && url.includes('database/connectivity')
          ? { data: { connected: true } }
          : { data: { status: 'ok', timestamp: '2026-04-09T00:00:00Z' } },
      ),
    ),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

import { backendApi } from '@/lib/backend-api';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useBackendHealth, useConnectionQuality } from '@/hooks/useBackendHealth';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useBackendHealth', () => {
  it('returns health status properties', () => {
    const { result } = renderHook(() => useBackendHealth(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isHealthy');
    expect(result.current).toHaveProperty('isDegraded');
    expect(result.current).toHaveProperty('isOffline');
    expect(result.current).toHaveProperty('status');
    expect(result.current).toHaveProperty('isChecking');
    expect(result.current).toHaveProperty('refetch');
  });

  it('isHealthy is boolean', () => {
    const { result } = renderHook(() => useBackendHealth(), { wrapper });
    expect(typeof result.current.isHealthy).toBe('boolean');
  });

  it('isDegraded is boolean', () => {
    const { result } = renderHook(() => useBackendHealth(), { wrapper });
    expect(typeof result.current.isDegraded).toBe('boolean');
  });

  it('isOffline is boolean', () => {
    const { result } = renderHook(() => useBackendHealth(), { wrapper });
    expect(typeof result.current.isOffline).toBe('boolean');
  });

  it('refetch is a function', () => {
    const { result } = renderHook(() => useBackendHealth(), { wrapper });
    expect(typeof result.current.refetch).toBe('function');
  });

  it('accepts options', () => {
    const { result } = renderHook(
      () => useBackendHealth({ enabled: true, interval: 60000, deep: true }),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });

  // R72-17: contract assertion — the deep probe must hit the REAL connectivity
  // endpoint and report the DB connected. Fails if it reverts to /health/db
  // (404 → always offline/disconnected).
  it('deep health reports databaseConnected against /health/database/connectivity', async () => {
    const { result } = renderHook(() => useBackendHealth({ deep: true }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.databaseConnected).toBe(true));
    expect(result.current.isOffline).toBe(false);
    expect(
      (backendApi.get as ReturnType<typeof vi.fn>).mock.calls.some((c) =>
        String(c[0]).includes('database/connectivity'),
      ),
    ).toBe(true);
  });

  it('can be disabled', () => {
    const { result } = renderHook(
      () => useBackendHealth({ enabled: false }),
      { wrapper }
    );
    expect(result.current).toBeDefined();
    expect(result.current.isChecking).toBe(false);
  });

  it('databaseConnected is boolean', () => {
    const { result } = renderHook(() => useBackendHealth(), { wrapper });
    expect(typeof result.current.databaseConnected).toBe('boolean');
  });
});

describe('useConnectionQuality', () => {
  it('returns quality and averageLatency', () => {
    const { result } = renderHook(() => useConnectionQuality(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('quality');
    expect(result.current).toHaveProperty('averageLatency');
    expect(result.current).toHaveProperty('isHealthy');
    expect(result.current).toHaveProperty('latencyHistory');
  });

  it('latencyHistory is an array', () => {
    const { result } = renderHook(() => useConnectionQuality(), { wrapper });
    expect(Array.isArray(result.current.latencyHistory)).toBe(true);
  });
});
