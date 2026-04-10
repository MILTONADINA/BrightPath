import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: { id: 'ann1', title: 'Test', message: 'Hello', created_at: '', updated_at: '' } }),
    patch: vi.fn().mockResolvedValue({ data: { id: 'ann1' } }),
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

vi.mock('@/lib/api/communication', () => ({
  fetchBroadcastRecipientCounts: vi.fn().mockResolvedValue({ students: 0, parents: 0, staff: 0 }),
}));

import { useAnnouncements, useBroadcastRecipientCounts } from '@/hooks/useAnnouncements';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAnnouncements', () => {
  it('returns query and mutation helpers', () => {
    const { result } = renderHook(() => useAnnouncements(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('announcements');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('createAnnouncement');
    expect(result.current).toHaveProperty('updateAnnouncement');
    expect(result.current).toHaveProperty('deleteAnnouncement');
  });

  it('announcements defaults to empty array', () => {
    const { result } = renderHook(() => useAnnouncements(), { wrapper });
    expect(Array.isArray(result.current.announcements)).toBe(true);
  });

  it('exposes pending flags', () => {
    const { result } = renderHook(() => useAnnouncements(), { wrapper });
    expect(result.current).toHaveProperty('isCreating');
    expect(result.current).toHaveProperty('isUpdating');
    expect(result.current).toHaveProperty('isDeleting');
  });

  it('accepts targetAudience param', () => {
    const { result } = renderHook(() => useAnnouncements('students'), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useBroadcastRecipientCounts', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useBroadcastRecipientCounts('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useBroadcastRecipientCounts(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
