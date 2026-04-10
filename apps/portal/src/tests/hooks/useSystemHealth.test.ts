import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/analytics', () => ({
  fetchSystemHealthMetrics: vi.fn().mockResolvedValue([]),
  recordSystemHealthMetric: vi.fn().mockResolvedValue({ id: 'metric1' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

import { useSystemHealth } from '@/hooks/useSystemHealth';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSystemHealth', () => {
  it('returns metrics, isLoading and recordMetric', () => {
    const { result } = renderHook(() => useSystemHealth(), { wrapper });
    expect(result.current).toHaveProperty('metrics');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('recordMetric');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useSystemHealth(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('recordMetric is a function', () => {
    const { result } = renderHook(() => useSystemHealth(), { wrapper });
    expect(typeof result.current.recordMetric).toBe('function');
  });

  it('accepts optional tenantId parameter', () => {
    const { result } = renderHook(() => useSystemHealth('t1'), { wrapper });
    expect(result.current).toHaveProperty('metrics');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('works without tenantId', () => {
    const { result } = renderHook(() => useSystemHealth(undefined), { wrapper });
    expect(result.current).toHaveProperty('metrics');
  });
});
