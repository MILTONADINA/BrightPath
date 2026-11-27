/**
 * Tests for usePlatformAuditLogs hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPlatformAuditLogsFiltered = vi.fn();
const mockFetchAuditLogUniqueActions = vi.fn();
const mockFetchAuditLogUniqueEntityTypes = vi.fn();
const mockDownloadBlob = vi.fn();
const mockExportAuditSnapshot = vi.fn();

vi.mock('@/lib/api/platform', () => ({
  fetchPlatformAuditLogsFiltered: (...args: unknown[]) => mockFetchPlatformAuditLogsFiltered(...args),
  fetchAuditLogUniqueActions: (...args: unknown[]) => mockFetchAuditLogUniqueActions(...args),
  fetchAuditLogUniqueEntityTypes: (...args: unknown[]) => mockFetchAuditLogUniqueEntityTypes(...args),
}));

vi.mock('@/lib/utils/download', () => ({
  downloadBlob: (...args: unknown[]) => mockDownloadBlob(...args),
}));

vi.mock('@/lib/tenant-isolation/audit-snapshot-export', () => ({
  exportAuditSnapshot: (...args: unknown[]) => mockExportAuditSnapshot(...args),
}));

vi.mock('@/lib/api/platform/control-plane-audit', () => ({
  toControlPlaneAuditFilters: (filters: unknown) => filters,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('date-fns')>();
  return {
    ...actual,
    format: vi.fn(actual.format),
  };
});

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { usePlatformAuditLogs } from '@/hooks/usePlatformAuditLogs';
import { toast } from 'sonner';

const sampleLogs = [
  {
    id: 'log-1',
    tenant_id: 'tenant-1',
    user_id: 'user-1',
    action: 'login',
    entity_type: 'user',
    entity_id: 'user-1',
    old_values: null,
    new_values: null,
    metadata: null,
    ip_address: '192.168.1.1',
    user_agent: 'Chrome/120',
    created_at: '2026-04-01T10:00:00Z',
  },
  {
    id: 'log-2',
    tenant_id: 'tenant-2',
    user_id: 'user-2',
    action: 'create_student',
    entity_type: 'student',
    entity_id: 'student-1',
    old_values: null,
    new_values: { name: 'Alice' },
    metadata: null,
    ip_address: '10.0.0.1',
    user_agent: 'Firefox/115',
    created_at: '2026-04-01T11:00:00Z',
  },
];

describe('usePlatformAuditLogs', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    mockFetchPlatformAuditLogsFiltered.mockResolvedValue(sampleLogs);
    mockFetchAuditLogUniqueActions.mockResolvedValue(['login', 'create_student']);
    mockFetchAuditLogUniqueEntityTypes.mockResolvedValue(['user', 'student']);
  });

  it('initialises with empty filters and showFilters=false', () => {
    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });

    expect(result.current.filters).toEqual({
      action: '',
      entity_type: '',
      tenant_id: '',
      user_id: '',
      dateFrom: '',
      dateTo: '',
      search: '',
    });
    expect(result.current.showFilters).toBe(false);
  });

  it('fetches audit logs on mount', async () => {
    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.logs).toEqual(sampleLogs);
    expect(mockFetchPlatformAuditLogsFiltered).toHaveBeenCalled();
  });

  it('fetches unique actions and entity types', async () => {
    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.uniqueActions).toEqual(['login', 'create_student']);
    expect(result.current.uniqueEntityTypes).toEqual(['user', 'student']);
  });

  it('updates filters via setFilters and refetches', async () => {
    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.setFilters((prev) => ({ ...prev, action: 'login' }));
    });

    await waitFor(() =>
      expect(mockFetchPlatformAuditLogsFiltered).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'login' })
      )
    );
  });

  it('hasActiveFilters is false with empty filters', async () => {
    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.hasActiveFilters).toBe(false);
  });

  it('hasActiveFilters is true when any filter has a value', async () => {
    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.setFilters((prev) => ({ ...prev, action: 'login' }));
    });

    expect(result.current.hasActiveFilters).toBe(true);
  });

  it('clearFilters resets all filters to empty strings', async () => {
    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.setFilters((prev) => ({ ...prev, action: 'login', search: 'test' }));
    });
    act(() => {
      result.current.clearFilters();
    });

    expect(result.current.filters.action).toBe('');
    expect(result.current.filters.search).toBe('');
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it('toggleFilters flips showFilters', async () => {
    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.showFilters).toBe(false);
    act(() => result.current.toggleFilters());
    expect(result.current.showFilters).toBe(true);
    act(() => result.current.toggleFilters());
    expect(result.current.showFilters).toBe(false);
  });

  it('selectedLog is null by default and can be set', async () => {
    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.selectedLog).toBeNull();
    act(() => result.current.setSelectedLog(sampleLogs[0]));
    expect(result.current.selectedLog).toEqual(sampleLogs[0]);
  });

  // Feature 37 FR-009: the export is built from one bound snapshot, never
  // from the loaded live page.
  it('handleExport exports one snapshot and reports its cohort size', async () => {
    mockExportAuditSnapshot.mockResolvedValue({ id: 'snap-1', scope_kind: 'PLATFORM_CONTROL_PLANE', as_of: '2026-11-01T10:00:00Z', expires_at: '2026-11-01T10:15:00Z', cohort_count: 2 });
    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.handleExport();
    });

    expect(mockExportAuditSnapshot).toHaveBeenCalledWith(expect.any(Object), expect.any(String), 'audit-logs');
    expect(toast.success).toHaveBeenCalledWith('Exported 2 control-plane record(s) from one snapshot');
  });

  // R120-21 — INV-TRUTH-001: the hook dropped the query's rejection on the floor,
  // so PlatformAuditLogs could not tell "the platform has no audit trail" from
  // "the audit-trail request failed". Both surfaces are now exposed.
  it('exposes isLogsError / logsError / refetchLogs when the fetch rejects', async () => {
    mockFetchPlatformAuditLogsFiltered.mockRejectedValue(new Error('Request failed with status code 503'));

    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });

    await waitFor(() => expect(result.current.isLogsError).toBe(true));
    expect(result.current.logs).toBeUndefined();
    expect((result.current.logsError as Error).message).toContain('503');
    expect(typeof result.current.refetchLogs).toBe('function');
  });

  it('an expired snapshot exports nothing and says so', async () => {
    const { TenantIsolationRequestError } = await import('@/lib/api/tenant-isolation-errors');
    mockExportAuditSnapshot.mockRejectedValue(new TenantIsolationRequestError({ kind: 'SNAPSHOT_EXPIRED', code: 'PAGE.SNAPSHOT.EXPIRED', retryAfterSeconds: null }));
    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.handleExport();
    });

    expect(mockDownloadBlob).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('The snapshot expired before every page was read; nothing was exported. Export again.');
  });

  it('handleExport shows error toast when export fails', async () => {
    mockExportAuditSnapshot.mockRejectedValueOnce(new Error('Blob error'));

    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.handleExport();
    });

    expect(toast.error).toHaveBeenCalledWith('Failed to export audit logs');
  });
});
