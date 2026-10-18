import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  fetchHouseholds: vi.fn().mockResolvedValue([]),
  createHousehold: vi.fn().mockResolvedValue({ id: 'h1', name: 'Kamau Family' }),
  updateHousehold: vi.fn().mockResolvedValue({ id: 'h1', name: 'Kamau Family Updated' }),
  linkStudentToHousehold: vi.fn().mockResolvedValue({ success: true }),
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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useHouseholds } from '@/hooks/useHouseholds';
import * as financialApi from '@/lib/api/financial';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useHouseholds', () => {
  it('returns households array and mutation functions', () => {
    const { result } = renderHook(() => useHouseholds(), { wrapper });
    expect(result.current).toBeDefined();
    expect(Array.isArray(result.current.households)).toBe(true);
  });

  it('exposes createHousehold function', () => {
    const { result } = renderHook(() => useHouseholds(), { wrapper });
    expect(typeof result.current.createHousehold).toBe('function');
  });

  it('exposes updateHousehold function', () => {
    const { result } = renderHook(() => useHouseholds(), { wrapper });
    expect(typeof result.current.updateHousehold).toBe('function');
  });

  it('exposes linkStudent function', () => {
    const { result } = renderHook(() => useHouseholds(), { wrapper });
    expect(typeof result.current.linkStudent).toBe('function');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useHouseholds(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('surfaces error from a failed households fetch', async () => {
    vi.mocked(financialApi.fetchHouseholds).mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useHouseholds(), { wrapper });
    await waitFor(() => {
      expect(result.current.error).toBeInstanceOf(Error);
    });
    expect((result.current.error as Error).message).toBe('boom');
  });

  it('calls linkStudentToHousehold with (householdId, studentId) order', async () => {
    const { result } = renderHook(() => useHouseholds(), { wrapper });
    act(() => {
      result.current.linkStudent({ studentId: 'stu-1', householdId: 'hh-1' });
    });
    await waitFor(() => {
      expect(financialApi.linkStudentToHousehold).toHaveBeenCalledWith('hh-1', 'stu-1');
    });
  });
});
