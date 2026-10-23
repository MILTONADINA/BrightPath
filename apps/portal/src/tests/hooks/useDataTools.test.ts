import { describe, it, expect, vi, afterEach } from 'vitest';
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

const mockBulkImportStudents = vi.hoisted(() => vi.fn().mockResolvedValue({ success: 3, failed: 0 }));

vi.mock('@/lib/csvParser', () => ({
  bulkImportStaff: vi.fn().mockResolvedValue({ success: 5, failed: 0 }),
  bulkImportStudents: mockBulkImportStudents,
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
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
import { backendApi } from '@/lib/backend-api';
import { logImportExecution } from '@/lib/api/data-ops';
import { logAuditEvent } from '@/lib/audit/auditLogger';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDataTools', () => {
  afterEach(() => vi.useRealTimers());
  it('useImportHistory returns defined result', () => {
    const { result } = renderHook(() => useImportHistory(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useImportHistory resolves to array', async () => {
    const { result } = renderHook(() => useImportHistory(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  // INV-TRUTH-001: an outage is not the honest-empty "no imports" result.
  it('useImportHistory exposes a rejected request with undefined data', async () => {
    vi.mocked(backendApi.get).mockRejectedValueOnce(new Error('import history outage'));
    const { result } = renderHook(() => useImportHistory(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toEqual(expect.objectContaining({ message: 'import history outage' }));
  });

  // The API returns raw audit_logs rows; the table reads a flat shape.
  const auditRow = {
    id: 'audit-1',
    tenant_id: 't1',
    user_id: 'u1',
    action: 'import_students',
    resource_type: 'import',
    resource_id: 'job-1',
    changes: {
      import_type: 'students',
      file_name: 'term1.csv',
      records_total: 10,
      records_success: 8,
      records_failed: 2,
    },
    status: 'success',
    created_at: '2026-10-19T10:00:00.000Z',
  };

  it('useImportHistory maps a real API row (changes.* and created_at) into the table shape', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: [auditRow],
      meta: { total: 1, limit: 10, hasMore: false, nextCursor: null },
    });
    const { result } = renderHook(() => useImportHistory(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([
      {
        id: 'audit-1',
        job_id: 'job-1',
        file_name: 'term1.csv',
        import_type: 'students',
        records_total: 10,
        records_success: 8,
        records_failed: 2,
        status: 'completed',
        started_at: '2026-10-19T10:00:00.000Z',
      },
    ]);
    expect(new Date(result.current.data![0].started_at).toString()).not.toBe('Invalid Date');
    expect(backendApi.get).toHaveBeenCalledWith('/admin/import-history?limit=10');
  });

  it('useImportHistory exposes meta.hasMore so the page cannot present 10 as the total', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: [auditRow],
      meta: { total: 57, limit: 10, hasMore: true, nextCursor: 'c' },
    });
    const { result } = renderHook(() => useImportHistory(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.hasMore).toBe(true);
    expect(result.current.total).toBe(57);
  });

  it('useImportHistory follows meta.nextCursor so imports older than the first page are reachable', async () => {
    vi.mocked(backendApi.get)
      .mockResolvedValueOnce({
        data: [auditRow],
        meta: { total: 2, limit: 10, hasMore: true, nextCursor: 'cursor/2+x' },
      })
      .mockResolvedValueOnce({
        data: [{ ...auditRow, id: 'audit-0', resource_id: 'job-0' }],
        meta: { total: 2, limit: 10, hasMore: false, nextCursor: null },
      });
    const { result } = renderHook(() => useImportHistory(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.hasMore).toBe(true);
    await act(async () => { await result.current.loadMore(); });
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(result.current.data!.map((row) => row.id)).toEqual(['audit-1', 'audit-0']);
    expect(result.current.hasMore).toBe(false);
    expect(backendApi.get).toHaveBeenLastCalledWith(
      `/admin/import-history?limit=10&after=${encodeURIComponent('cursor/2+x')}`,
    );
  });

  it('useImportHistory rejects a malformed row instead of rendering undefined cells', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({ data: [{ action: 'import_staff' }] });
    const { result } = renderHook(() => useImportHistory(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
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

  it('threads one tenant calendar day into the student import context', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T10:30:00.000Z'));
    const { result } = renderHook(() => useStudentsImport(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync([{ admission_number: 'A-1' }]);
    });
    expect(mockBulkImportStudents).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ tenantDay: '2026-08-22' }),
    );
  });

  // INV-CONTRACT-035 recorded decision: a client-run import has no server job,
  // so it is absent from GET /admin/import-history. It is NOT silent: the only
  // trace is this client-reported security event, which cannot attest an outcome.
  it.each([
    ['staff', useStaffImport, 'staff.bulk_imported'],
    ['students', useStudentsImport, 'students.bulk_imported'],
  ] as const)('%s import leaves exactly the client-reported audit event, no history row', async (_name, useHook, action) => {
    const { result } = renderHook(() => useHook(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync([{ admission_number: 'A-1' }]);
    });
    expect(logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action, tenantId: 't1' }),
    );
    expect(logImportExecution).not.toHaveBeenCalled();
  });

  it.each([
    ['staff', useStaffImport],
    ['students', useStudentsImport],
  ] as const)('%s import never posts a client-authored log_history body', async (_name, useHook) => {
    const { result } = renderHook(() => useHook(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync([{ admission_number: 'A-1' }]);
    });
    expect(backendApi.post).not.toHaveBeenCalledWith(
      '/data/import/log',
      expect.anything(),
    );
    expect(logImportExecution).not.toHaveBeenCalled();
  });
});
