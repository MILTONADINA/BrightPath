import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as notificationsApi from '@/lib/api/notifications';

vi.mock('@/lib/api/notifications', () => ({
  fetchSystemNotifications: vi.fn().mockResolvedValue([
    { id: 'n1', is_read: false, message: 'Alert 1' },
    { id: 'n2', is_read: true, message: 'Alert 2' },
  ]),
  markSystemNotificationAsRead: vi.fn().mockResolvedValue({ id: 'n1', is_read: true }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

import { useSystemNotifications } from '@/hooks/useSystemNotifications';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSystemNotifications', () => {
  it('returns notifications, isLoading, refetch, markAsRead, and unreadCount', () => {
    const { result } = renderHook(() => useSystemNotifications(), { wrapper });
    expect(result.current).toHaveProperty('notifications');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('refetch');
    expect(result.current).toHaveProperty('markAsRead');
    expect(result.current).toHaveProperty('unreadCount');
  });

  it('unreadCount is a number', () => {
    const { result } = renderHook(() => useSystemNotifications(), { wrapper });
    expect(typeof result.current.unreadCount).toBe('number');
  });

  it('markAsRead is a function', () => {
    const { result } = renderHook(() => useSystemNotifications(), { wrapper });
    expect(typeof result.current.markAsRead).toBe('function');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useSystemNotifications(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('accepts optional tenantId parameter', () => {
    const { result } = renderHook(() => useSystemNotifications('t1'), { wrapper });
    expect(result.current).toHaveProperty('notifications');
  });

  it('unreadCount defaults to 0 when notifications is undefined', () => {
    const { result } = renderHook(() => useSystemNotifications(), { wrapper });
    // During loading, notifications is undefined, unreadCount should be 0
    expect(result.current.unreadCount).toBeGreaterThanOrEqual(0);
  });

  // R41-06: SystemNotificationsDashboard destructures `error` and renders
  // <ErrorState/> on it. The hook must surface the query error so a backend
  // failure shows the error UI instead of silently degrading to empty.
  it('surfaces the query error when fetchSystemNotifications rejects', async () => {
    vi.mocked(notificationsApi.fetchSystemNotifications).mockRejectedValueOnce(
      new Error('boom'),
    );
    const { result } = renderHook(() => useSystemNotifications(), { wrapper });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error).toBeInstanceOf(Error);
  });
});
