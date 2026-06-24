import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/notifications', () => ({
  fetchNotifications: vi.fn().mockResolvedValue([
    { id: 'n1', body: 'Test notification', status: 'unread', created_at: '2026-01-01' },
  ]),
  fetchUnreadCount: vi.fn().mockResolvedValue(3),
  markAsRead: vi.fn().mockResolvedValue(undefined),
  markAllAsRead: vi.fn().mockResolvedValue(undefined),
  deleteNotification: vi.fn().mockResolvedValue(undefined),
  createNotification: vi.fn().mockResolvedValue({ id: 'n2' }),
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/lib/config', () => ({
  getConfig: vi.fn().mockReturnValue({
    polling: { notificationsRefetchMs: 30000 },
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

// Mock dynamic backend-api-client import used in some mutations
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    post: vi.fn().mockResolvedValue({ data: { notifiedCount: 2 } }),
  },
}));

import * as notificationsApi from '@/lib/api/notifications';
import {
  useNotifications,
  useUnreadNotificationsCount,
  useMarkNotificationAsRead,
  useMarkAllNotificationsAsRead,
  useDeleteNotification,
  useSendNotification,
} from '@/hooks/useNotifications';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useNotifications', () => {
  it('returns query result shape', () => {
    const { result } = renderHook(() => useNotifications(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('isError');
  });

  it('accepts a limit parameter', () => {
    const { result } = renderHook(() => useNotifications(50), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('is enabled when profile exists', () => {
    const { result } = renderHook(() => useNotifications(), { wrapper });
    expect(result.current.fetchStatus).not.toBe('idle');
  });
});

describe('useUnreadNotificationsCount', () => {
  it('returns query result shape', () => {
    const { result } = renderHook(() => useUnreadNotificationsCount(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useMarkNotificationAsRead', () => {
  it('returns mutation result shape', () => {
    const { result } = renderHook(() => useMarkNotificationAsRead(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('isPending is false initially', () => {
    const { result } = renderHook(() => useMarkNotificationAsRead(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useMarkAllNotificationsAsRead', () => {
  it('returns mutation result shape', () => {
    const { result } = renderHook(() => useMarkAllNotificationsAsRead(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useDeleteNotification', () => {
  it('returns mutation result shape', () => {
    const { result } = renderHook(() => useDeleteNotification(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useSendNotification', () => {
  it('returns mutation result shape', () => {
    const { result } = renderHook(() => useSendNotification(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('mutate is a function', () => {
    const { result } = renderHook(() => useSendNotification(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('does not send a client tenant_id (backend derives it from the JWT)', async () => {
    const { result } = renderHook(() => useSendNotification(), { wrapper });
    result.current.mutate({
      recipientId: 'u2',
      subject: 'Hi',
      body: 'Body text',
    });
    await waitFor(() => expect(notificationsApi.createNotification).toHaveBeenCalled());
    expect(notificationsApi.createNotification).toHaveBeenCalledWith({
      user_id: 'u2',
      title: 'Hi',
      message: 'Body text',
      type: 'info',
      metadata: undefined,
    });
    const payload = vi.mocked(notificationsApi.createNotification).mock.calls[0][0];
    expect(payload).not.toHaveProperty('tenant_id');
  });
});
