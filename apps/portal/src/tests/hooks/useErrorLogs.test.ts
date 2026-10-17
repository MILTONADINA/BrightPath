import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sessions', () => ({
  fetchErrorLogs: vi.fn().mockResolvedValue([
    {
      id: 'err1',
      error_type: 'NullPointerException',
      message: 'Cannot read property of null',
      created_at: '2026-04-09T08:00:00Z',
      resolved: false,
      resolved_at: null,
      resolved_by: null,
    },
  ]),
  createErrorLog: vi.fn().mockResolvedValue({
    id: 'err2',
    error_type: 'NetworkError',
    message: 'Connection refused',
    created_at: '2026-04-09T09:00:00Z',
    resolved: false,
    resolved_at: null,
    resolved_by: null,
  }),
  resolveErrorLog: vi.fn().mockResolvedValue({ id: 'err1', resolved: true }),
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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import { useErrorLogs } from '@/hooks/useErrorLogs';
import * as sessionsApi from '@/lib/api/sessions';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useErrorLogs', () => {
  it('returns defined result', () => {
    const { result } = renderHook(() => useErrorLogs('t1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('has isLoading boolean', () => {
    const { result } = renderHook(() => useErrorLogs('t1'), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('resolves errors array', async () => {
    const { result } = renderHook(() => useErrorLogs('t1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.errors)).toBe(true);
  });

  it('surfaces query failures and exposes retry', async () => {
    vi.mocked(sessionsApi.fetchErrorLogs).mockRejectedValueOnce(new Error('monitor unavailable'));

    const { result } = renderHook(() => useErrorLogs('t1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toEqual(new Error('monitor unavailable'));
    expect(result.current.isError).toBe(true);
    expect(typeof result.current.refetch).toBe('function');
  });

  it('exposes logError mutate function', () => {
    const { result } = renderHook(() => useErrorLogs('t1'), { wrapper });
    expect(typeof result.current.logError).toBe('function');
  });

  it('exposes resolveError mutate function', () => {
    const { result } = renderHook(() => useErrorLogs('t1'), { wrapper });
    expect(typeof result.current.resolveError).toBe('function');
  });

  it('resolveError can be called', async () => {
    const { result } = renderHook(() => useErrorLogs('t1'), { wrapper });
    await act(async () => {
      result.current.resolveError('err1');
    });
    expect(result.current.resolveError).toBeDefined();
  });
});
