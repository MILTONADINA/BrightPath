import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/activities', () => ({
  fetchActivities: vi.fn().mockResolvedValue([]),
  fetchActivityById: vi.fn().mockResolvedValue({}),
  fetchActivityParticipants: vi.fn().mockResolvedValue([]),
  getActivityStats: vi.fn().mockResolvedValue({}),
  createActivity: vi.fn().mockResolvedValue({ id: '1' }),
  updateActivity: vi.fn().mockResolvedValue({}),
  deleteActivity: vi.fn().mockResolvedValue(undefined),
  addParticipant: vi.fn().mockResolvedValue({}),
  removeParticipant: vi.fn().mockResolvedValue(undefined),
  fetchActivitySessions: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import { useActivities, useActivity, useActivityStats, useCreateActivity } from '@/hooks/queries/useActivities';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useActivities hooks', () => {
  it('useActivities returns query result', () => {
    const { result } = renderHook(() => useActivities(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current.isLoading).toBeDefined();
  });

  it('useActivity returns query result', () => {
    const { result } = renderHook(() => useActivity('a1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useActivityStats returns query result', () => {
    const { result } = renderHook(() => useActivityStats(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useCreateActivity returns mutation', () => {
    const { result } = renderHook(() => useCreateActivity(), { wrapper });
    expect(result.current.mutateAsync).toBeDefined();
  });
});
