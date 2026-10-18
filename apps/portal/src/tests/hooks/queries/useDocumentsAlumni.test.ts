import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider, matchQuery } from '@tanstack/react-query';

vi.mock('@/lib/api/documents', () => ({
  uploadFileToStorage: vi.fn().mockResolvedValue({}),
  uploadDocument: vi.fn().mockResolvedValue({}),
  updateDocument: vi.fn().mockResolvedValue({}),
  deleteDocument: vi.fn().mockResolvedValue(undefined),
  fetchDocuments: vi
    .fn()
    .mockResolvedValue({ items: [], pageInfo: { page: 1, limit: 25, total: 0, hasMore: false } }),
  fetchDocumentById: vi.fn().mockResolvedValue({}),
  logDocumentAccess: vi.fn().mockResolvedValue(undefined),
  downloadDocument: vi.fn().mockResolvedValue({}),
  getDocumentAccessLogs: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/lib/api/alumni', () => ({
  createAlumni: vi.fn().mockResolvedValue({}),
  updateAlumni: vi.fn().mockResolvedValue({}),
  fetchAlumni: vi.fn().mockResolvedValue([]),
  fetchAlumniById: vi.fn().mockResolvedValue({}),
  addAlumniEmployment: vi.fn().mockResolvedValue({}),
  updateAlumniEmployment: vi.fn().mockResolvedValue({}),
  recordAlumniDonation: vi.fn().mockResolvedValue({}),
  markThankYouSent: vi.fn().mockResolvedValue(undefined),
  fetchAlumniDonations: vi.fn().mockResolvedValue([]),
  getAlumniDonationStats: vi.fn().mockResolvedValue({}),
  createAlumniEvent: vi.fn().mockResolvedValue({}),
  fetchAlumniEvents: vi.fn().mockResolvedValue([]),
  getAlumniStatistics: vi.fn().mockResolvedValue({}),
  fetchAlumniProfiles: vi.fn().mockResolvedValue([]),
  createAlumniProfile: vi.fn().mockResolvedValue({}),
  updateAlumniProfile: vi.fn().mockResolvedValue({}),
  fetchDonations: vi.fn().mockResolvedValue([]),
  getAlumniStats: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useDocuments,
  useDocument,
  useDocumentAccessLogs,
  useAlumni,
  useAlumniMember,
  useAlumniDonations,
  useAlumniDonationStats,
  useAlumniEvents,
  useAlumniStatistics,
  useUploadDocument,
  useUpdateDocument,
  useDeleteDocument,
  useCreateAlumni,
  useUpdateAlumni,
  useAddAlumniEmployment,
  useRecordAlumniDonation,
  useCreateAlumniEvent,
} from '@/hooks/queries/useDocumentsAlumni';
import { uploadDocument } from '@/lib/api/documents';
import { logAuditEvent } from '@/lib/audit/auditLogger';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDocumentsAlumni hooks', () => {
  it('useDocuments returns result', () => {
    const { result } = renderHook(() => useDocuments(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDocument returns result', () => {
    const { result } = renderHook(() => useDocument('doc1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDocumentAccessLogs returns result', () => {
    const { result } = renderHook(() => useDocumentAccessLogs('doc1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAlumni returns result', () => {
    const { result } = renderHook(() => useAlumni(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAlumniMember returns result', () => {
    const { result } = renderHook(() => useAlumniMember('a1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAlumniDonations returns result', () => {
    const { result } = renderHook(() => useAlumniDonations(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAlumniDonationStats returns result', () => {
    const { result } = renderHook(() => useAlumniDonationStats(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAlumniEvents returns result', () => {
    const { result } = renderHook(() => useAlumniEvents(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAlumniStatistics returns result', () => {
    const { result } = renderHook(() => useAlumniStatistics(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUploadDocument returns mutation', () => {
    const { result } = renderHook(() => useUploadDocument(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('records the uploaded File name from the live input contract', async () => {
    vi.mocked(uploadDocument).mockResolvedValueOnce({ id: 'doc1' } as never);
    vi.mocked(logAuditEvent).mockClear();
    const { result } = renderHook(() => useUploadDocument(), { wrapper });
    result.current.mutate({
      title: 'Policy',
      document_type: 'administrative',
      file: new File(['policy'], 'policy.pdf', { type: 'application/pdf' }),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ details: { fileName: 'policy.pdf' } })
    );
  });
  it('useUpdateDocument returns mutation', () => {
    const { result } = renderHook(() => useUpdateDocument(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDeleteDocument returns mutation', () => {
    const { result } = renderHook(() => useDeleteDocument(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateAlumni returns mutation', () => {
    const { result } = renderHook(() => useCreateAlumni(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUpdateAlumni returns mutation', () => {
    const { result } = renderHook(() => useUpdateAlumni(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAddAlumniEmployment returns mutation', () => {
    const { result } = renderHook(() => useAddAlumniEmployment(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useRecordAlumniDonation returns mutation', () => {
    const { result } = renderHook(() => useRecordAlumniDonation(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useRecordAlumniDonation invalidates donation-stats for a concrete year (R75 stale-card fix)', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
    const yearWrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client: qc }, children);
    const { result } = renderHook(() => useRecordAlumniDonation(), { wrapper: yearWrapper });
    result.current.mutate({ alumni_id: 'a1', amount: 100 } as never);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    // The invalidated prefix must match the live AlumniDashboard key ['alumni','donation-stats', <year>]
    const liveStatsKey = ['alumni', 'donation-stats', new Date().getFullYear()];
    const matched = invalidateSpy.mock.calls.some(([filters]) =>
      filters?.queryKey
        ? matchQuery({ queryKey: filters.queryKey }, { queryKey: liveStatsKey } as never)
        : false
    );
    expect(matched).toBe(true);
    invalidateSpy.mockRestore();
  });
  it('useCreateAlumniEvent returns mutation', () => {
    const { result } = renderHook(() => useCreateAlumniEvent(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
