/**
 * Tests for useMessages hooks (hooks/queries/useMessages.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/messages', () => ({
  fetchMessages: vi.fn().mockResolvedValue({
    data: [{ id: 'm1', subject: 'Hello' }],
    meta: { total: 1, page: 1, limit: 25, hasMore: false },
  }),
  fetchMessageById: vi.fn().mockResolvedValue({ id: 'm1', subject: 'Hello' }),
  fetchMessageThread: vi.fn().mockResolvedValue([{ id: 'm1' }, { id: 'm2' }]),
  getUnreadCount: vi.fn().mockResolvedValue(3),
  searchMessages: vi.fn().mockResolvedValue([{ id: 'm1', subject: 'Hello' }]),
  sendMessage: vi.fn().mockResolvedValue({ id: 'm1' }),
  markAsRead: vi.fn().mockResolvedValue(undefined),
  markAsUnread: vi.fn().mockResolvedValue(undefined),
  archiveMessage: vi.fn().mockResolvedValue({ id: 'm1', archived: true }),
  deleteMessage: vi.fn().mockResolvedValue(undefined),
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useMessages,
  useMessage,
  useMessageThread,
  useUnreadCount,
  useSearchMessages,
  useSendMessage,
  useMarkAsRead,
  useMarkAsUnread,
  useArchiveMessage,
  useDeleteMessage,
} from '@/hooks/queries/useMessages';

import * as messagesApi from '@/lib/api/messages';

describe('useMessages hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  describe('useMessages', () => {
    it('fetches inbox messages by default', async () => {
      const { result } = renderHook(() => useMessages(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({
        data: [{ id: 'm1', subject: 'Hello' }],
        meta: { total: 1, page: 1, limit: 25, hasMore: false },
      });
      expect(messagesApi.fetchMessages).toHaveBeenCalledWith('u1', 'inbox');
    });

    it('fetches sent messages when folder is sent', async () => {
      const { result } = renderHook(() => useMessages('sent'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(messagesApi.fetchMessages).toHaveBeenCalledWith('u1', 'sent');
    });
  });

  describe('useMessage', () => {
    it('fetches a single message', async () => {
      const { result } = renderHook(() => useMessage('m1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ id: 'm1', subject: 'Hello' });
    });

    it('is disabled when id is empty', () => {
      const { result } = renderHook(() => useMessage(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useMessageThread', () => {
    it('fetches message thread', async () => {
      const { result } = renderHook(() => useMessageThread('m1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(messagesApi.fetchMessageThread).toHaveBeenCalledWith('m1');
    });

    it('is disabled when parentMessageId is empty', () => {
      const { result } = renderHook(() => useMessageThread(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useUnreadCount', () => {
    it('fetches unread message count', async () => {
      const { result } = renderHook(() => useUnreadCount(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toBe(3);
      expect(messagesApi.getUnreadCount).toHaveBeenCalledWith('u1');
    });
  });

  describe('useSearchMessages', () => {
    it('searches messages when query is at least 2 chars', async () => {
      const { result } = renderHook(() => useSearchMessages('hello'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(messagesApi.searchMessages).toHaveBeenCalledWith('u1', 'hello');
    });

    it('is disabled when query is less than 2 chars', () => {
      const { result } = renderHook(() => useSearchMessages('h'), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useSendMessage', () => {
    it('sends a message', async () => {
      const { result } = renderHook(() => useSendMessage(), { wrapper });
      await act(async () => {
        result.current.mutate({
          subject: 'Hello',
          body: 'Test message',
          recipient_ids: ['u2'],
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(messagesApi.sendMessage).toHaveBeenCalled();
    });
  });

  describe('useMarkAsRead', () => {
    it('marks a message as read', async () => {
      const { result } = renderHook(() => useMarkAsRead(), { wrapper });
      await act(async () => {
        result.current.mutate('m1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(messagesApi.markAsRead).toHaveBeenCalledWith('m1');
    });
  });

  describe('useMarkAsUnread', () => {
    it('marks a message as unread', async () => {
      const { result } = renderHook(() => useMarkAsUnread(), { wrapper });
      await act(async () => {
        result.current.mutate('m1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(messagesApi.markAsUnread).toHaveBeenCalledWith('m1');
    });
  });

  describe('useArchiveMessage', () => {
    it('archives a message', async () => {
      const { result } = renderHook(() => useArchiveMessage(), { wrapper });
      await act(async () => {
        result.current.mutate('m1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(messagesApi.archiveMessage).toHaveBeenCalledWith('m1');
    });
  });

  describe('useDeleteMessage', () => {
    it('deletes a message', async () => {
      const { result } = renderHook(() => useDeleteMessage(), { wrapper });
      await act(async () => {
        result.current.mutate('m1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(messagesApi.deleteMessage).toHaveBeenCalledWith('m1');
    });
  });
});
