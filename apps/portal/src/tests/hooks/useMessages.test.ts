import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/messages', () => ({
  fetchMessages: vi.fn().mockResolvedValue([]),
  fetchMessageById: vi.fn().mockResolvedValue({ id: 'msg1', subject: 'Hello', body: 'World' }),
  sendMessage: vi.fn().mockResolvedValue({ id: 'msg2' }),
  markAsRead: vi.fn().mockResolvedValue(undefined),
  archiveMessage: vi.fn().mockResolvedValue(undefined),
  deleteMessage: vi.fn().mockResolvedValue(undefined),
  getUnreadCount: vi.fn().mockResolvedValue(3),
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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// useFeatureConfigurationPrompt is re-exported from useMessages
vi.mock('@/hooks/useFeatureConfigurationPrompt', () => ({
  useFeatureConfigurationPrompt: vi.fn().mockReturnValue({ show: false }),
}));

import {
  useMessage,
  useMessages,
  useUnreadMessageCount,
  useMarkMessageAsRead,
  useArchiveMessage,
  useDeleteMessage,
} from '@/hooks/useMessages';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useMessage', () => {
  it('is enabled when messageId provided', () => {
    const { result } = renderHook(() => useMessage('msg1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when messageId is undefined', () => {
    const { result } = renderHook(() => useMessage(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useMessages', () => {
  it('returns messages array, isLoading, sendMessage, and isSending', () => {
    const { result } = renderHook(() => useMessages(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('messages');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('sendMessage');
    expect(result.current).toHaveProperty('isSending');
  });

  it('propagates the query error and retry contract to routed consumers', () => {
    const { result } = renderHook(() => useMessages(), { wrapper });
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('refetch');
    expect(typeof result.current.refetch).toBe('function');
  });

  // R19-09 regression: MessagesTable destructures `deleteMessage`/`isDeleting`
  // from this hook. Before the fix the hook never returned them, so the
  // confirm-delete handler invoked undefined() -> TypeError.
  it('returns a callable deleteMessage and a boolean isDeleting', () => {
    const { result } = renderHook(() => useMessages(), { wrapper });
    expect(result.current).toHaveProperty('deleteMessage');
    expect(typeof result.current.deleteMessage).toBe('function');
    expect(result.current).toHaveProperty('isDeleting');
    expect(typeof result.current.isDeleting).toBe('boolean');
  });

  it('deleteMessage calls the real delete API with the message id', async () => {
    const messagesApi = await import('@/lib/api/messages');
    const { result } = renderHook(() => useMessages(), { wrapper });
    await result.current.deleteMessage('msg-del-1');
    expect(messagesApi.deleteMessage).toHaveBeenCalledWith('msg-del-1');
  });

  it('messages is an array', () => {
    const { result } = renderHook(() => useMessages(), { wrapper });
    expect(Array.isArray(result.current.messages)).toBe(true);
  });

  it('accepts type option', () => {
    const { result } = renderHook(() => useMessages({ type: 'sent' }), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('messages');
  });

  it('accepts archived type option', () => {
    const { result } = renderHook(() => useMessages({ type: 'archived' }), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('sendMessage is a function', () => {
    const { result } = renderHook(() => useMessages(), { wrapper });
    expect(typeof result.current.sendMessage).toBe('function');
  });

  it('isSending is a boolean', () => {
    const { result } = renderHook(() => useMessages(), { wrapper });
    expect(typeof result.current.isSending).toBe('boolean');
  });
});

describe('useUnreadMessageCount', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useUnreadMessageCount(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useMarkMessageAsRead', () => {
  it('returns mutation with mutate and isPending', () => {
    const { result } = renderHook(() => useMarkMessageAsRead(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useArchiveMessage', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useArchiveMessage(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useDeleteMessage', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDeleteMessage(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
