import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/communication', () => ({
  fetchBroadcastLogs: vi.fn().mockResolvedValue([]),
  createBroadcastLog: vi.fn().mockResolvedValue({ id: 'bl-1' }),
  updateBroadcastLog: vi.fn().mockResolvedValue({ id: 'bl-1' }),
}));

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

import { useBroadcastLogs } from '@/hooks/useBroadcastLogs';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useBroadcastLogs', () => {
  it('returns all expected properties', () => {
    const { result } = renderHook(() => useBroadcastLogs(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('logs');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('createBroadcast');
    expect(result.current).toHaveProperty('updateBroadcast');
    expect(result.current).toHaveProperty('isCreating');
    expect(result.current).toHaveProperty('isUpdating');
  });

  it('logs defaults to empty array', () => {
    const { result } = renderHook(() => useBroadcastLogs(), { wrapper });
    expect(Array.isArray(result.current.logs)).toBe(true);
  });

  it('createBroadcast is a function', () => {
    const { result } = renderHook(() => useBroadcastLogs(), { wrapper });
    expect(typeof result.current.createBroadcast).toBe('function');
  });

  it('updateBroadcast is a function', () => {
    const { result } = renderHook(() => useBroadcastLogs(), { wrapper });
    expect(typeof result.current.updateBroadcast).toBe('function');
  });

  it('isCreating and isUpdating are boolean', () => {
    const { result } = renderHook(() => useBroadcastLogs(), { wrapper });
    expect(typeof result.current.isCreating).toBe('boolean');
    expect(typeof result.current.isUpdating).toBe('boolean');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useBroadcastLogs(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });
});
