import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/notifications', () => ({
  fetchNotificationPreferences: vi.fn().mockResolvedValue({
    email: true,
    sms: false,
    push: true,
    in_app: true,
    grade_updates: true,
    attendance_alerts: true,
    fee_reminders: true,
    announcements: true,
  }),
  updateNotificationPreferences: vi.fn().mockResolvedValue({ updated: true }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import {
  useNotificationPreferences,
  useUpdateNotificationPreferences,
} from '@/hooks/useNotificationPreferences';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useNotificationPreferences', () => {
  it('returns query result shape', () => {
    const { result } = renderHook(() => useNotificationPreferences(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('isError');
  });

  it('starts fetching immediately (no guard condition)', () => {
    const { result } = renderHook(() => useNotificationPreferences(), { wrapper });
    expect(result.current.fetchStatus).toBe('fetching');
  });

  it('calls fetchNotificationPreferences', async () => {
    const { fetchNotificationPreferences } = await import('@/lib/api/notifications');
    renderHook(() => useNotificationPreferences(), { wrapper });
    await vi.waitFor(() => {
      expect(fetchNotificationPreferences).toHaveBeenCalled();
    });
  });
});

describe('useUpdateNotificationPreferences', () => {
  it('returns mutation result shape', () => {
    const { result } = renderHook(() => useUpdateNotificationPreferences(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
    expect(result.current).toHaveProperty('isError');
  });

  it('isPending is false initially', () => {
    const { result } = renderHook(() => useUpdateNotificationPreferences(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });

  it('mutate is a function', () => {
    const { result } = renderHook(() => useUpdateNotificationPreferences(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});
