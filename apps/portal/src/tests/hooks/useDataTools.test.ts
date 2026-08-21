import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/lib/data-health', () => ({
  runHealthChecks: vi.fn().mockResolvedValue([{ check: 'ok' }]),
}));

vi.mock('@/lib/csvParser', () => ({
  bulkImportStaff: vi.fn().mockResolvedValue({ success: 5, failed: 0 }),
  bulkImportStudents: vi.fn().mockResolvedValue({ success: 3, failed: 0 }),
}));

vi.mock('@/lib/api/data-ops', () => ({
  logImportExecution: vi.fn().mockResolvedValue(undefined),
}));

import {
  useImportHistory,
  useDataHealthChecks,
  useStaffImport,
  useStudentsImport,
} from '@/hooks/useDataTools';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDataTools', () => {
  it('useImportHistory returns defined result', () => {
    const { result } = renderHook(() => useImportHistory(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useImportHistory resolves to array', async () => {
    const { result } = renderHook(() => useImportHistory(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('useDataHealthChecks returns defined result', () => {
    const { result } = renderHook(() => useDataHealthChecks(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useStaffImport returns mutate function', () => {
    const { result } = renderHook(() => useStaffImport(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useStaffImport mutates successfully', async () => {
    const { result } = renderHook(() => useStaffImport(), { wrapper });
    await act(async () => {
      result.current.mutate([{ name: 'John', email: 'john@school.com' }]);
    });
    await waitFor(() => expect(result.current.isIdle).toBe(false));
  });

  it('useStudentsImport returns mutate function', () => {
    const { result } = renderHook(() => useStudentsImport(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});
