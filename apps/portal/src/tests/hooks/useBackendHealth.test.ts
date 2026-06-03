import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: { status: 'ok', timestamp: '2026-04-09T00:00:00Z', database: 'connected' } }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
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
