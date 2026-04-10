import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/announcements', () => ({
  fetchAnnouncements: vi.fn().mockResolvedValue([]),
  fetchAnnouncementById: vi.fn().mockResolvedValue({}),
  createAnnouncement: vi.fn().mockResolvedValue({}),
  updateAnnouncement: vi.fn().mockResolvedValue({}),
  deleteAnnouncement: vi.fn().mockResolvedValue(undefined),
  publishAnnouncement: vi.fn().mockResolvedValue({}),
  unpublishAnnouncement: vi.fn().mockResolvedValue({}),
  pinAnnouncement: vi.fn().mockResolvedValue({}),
  getActiveAnnouncements: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  useAnnouncements,
  useAnnouncement,
  useActiveAnnouncements,
  useCreateAnnouncement,
  useUpdateAnnouncement,
  useDeleteAnnouncement,
  usePublishAnnouncement,
  useUnpublishAnnouncement,
  usePinAnnouncement,
} from '@/hooks/queries/useAnnouncements';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAnnouncements hooks', () => {
  it('useAnnouncements returns result', () => {
    const { result } = renderHook(() => useAnnouncements(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAnnouncement returns result', () => {
    const { result } = renderHook(() => useAnnouncement('a1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useActiveAnnouncements returns result', () => {
    const { result } = renderHook(() => useActiveAnnouncements(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateAnnouncement returns mutation', () => {
    const { result } = renderHook(() => useCreateAnnouncement(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUpdateAnnouncement returns mutation', () => {
    const { result } = renderHook(() => useUpdateAnnouncement(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDeleteAnnouncement returns mutation', () => {
    const { result } = renderHook(() => useDeleteAnnouncement(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('usePublishAnnouncement returns mutation', () => {
    const { result } = renderHook(() => usePublishAnnouncement(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUnpublishAnnouncement returns mutation', () => {
    const { result } = renderHook(() => useUnpublishAnnouncement(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('usePinAnnouncement returns mutation', () => {
    const { result } = renderHook(() => usePinAnnouncement(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
