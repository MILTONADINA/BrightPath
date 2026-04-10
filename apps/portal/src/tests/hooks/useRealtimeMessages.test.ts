import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Supabase Realtime mock
let channelCallback: ((payload: unknown) => void) | null = null;
let subscribeStatusCallback: ((status: string) => void) | null = null;

const { mockRemoveChannel, mockChannelFn, mockChannel } = vi.hoisted(() => {
  const mockRemoveChannel = vi.fn();
  const mockChannel: {
    on: ReturnType<typeof vi.fn>;
    subscribe: ReturnType<typeof vi.fn>;
  } = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn(),
  };
  const mockChannelFn = vi.fn(() => mockChannel);
  return { mockRemoveChannel, mockChannelFn, mockChannel };
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    channel: mockChannelFn,
    removeChannel: mockRemoveChannel,
  },
}));

import { useRealtimeMessages } from '@/hooks/useRealtimeMessages';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useRealtimeMessages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    channelCallback = null;
    subscribeStatusCallback = null;
    // Re-apply implementation after clearAllMocks
    mockChannelFn.mockImplementation(() => {
      mockChannel.on.mockImplementation(
        (_event: unknown, _filter: unknown, cb: (p: unknown) => void) => {
          channelCallback = cb;
          return mockChannel;
        }
      );
      mockChannel.subscribe.mockImplementation((cb?: (status: string) => void) => {
        subscribeStatusCallback = cb ?? null;
        return mockChannel;
      });
      return mockChannel;
    });
  });

  describe('when conversationId is undefined', () => {
    it('does not subscribe to channel', () => {
      renderHook(() => useRealtimeMessages(undefined), {
        wrapper: makeWrapper(),
      });

      expect(mockChannel.subscribe).not.toHaveBeenCalled();
    });
  });

  describe('when conversationId is provided', () => {
    it('subscribes to the correct channel', () => {
      renderHook(() => useRealtimeMessages('conv-123'), {
        wrapper: makeWrapper(),
      });

      expect(mockChannelFn).toHaveBeenCalledWith('portal-messages:conv-123');
    });

    it('sets up postgres_changes listener for INSERT events', () => {
      renderHook(() => useRealtimeMessages('conv-123'), {
        wrapper: makeWrapper(),
      });

      expect(mockChannel.on).toHaveBeenCalledWith(
        'postgres_changes',
        expect.objectContaining({
          event: 'INSERT',
          table: 'conversation_messages',
          filter: 'conversation_id=eq.conv-123',
        }),
        expect.any(Function)
      );
    });

    it('calls subscribe after configuring listener', () => {
      renderHook(() => useRealtimeMessages('conv-456'), {
        wrapper: makeWrapper(),
      });

      expect(mockChannel.subscribe).toHaveBeenCalled();
    });
  });

  describe('new message handling', () => {
    it('appends new message to query cache', async () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      qc.setQueryData(['messages', 'conv-789'], [{ id: 'm1', body: 'hello' }]);

      const wrapper = ({ children }: { children: React.ReactNode }) =>
        React.createElement(QueryClientProvider, { client: qc }, children);

      renderHook(() => useRealtimeMessages('conv-789'), { wrapper });

      await act(async () => {
        channelCallback?.({ new: { id: 'm2', body: 'world' } });
      });

      const cached = qc.getQueryData<{ id: string }[]>(['messages', 'conv-789']);
      expect(cached).toHaveLength(2);
      expect(cached?.find((m) => m.id === 'm2')).toBeTruthy();
    });

    it('deduplicates messages already in cache', async () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      qc.setQueryData(['messages', 'conv-789'], [{ id: 'm1', body: 'hello' }]);

      const wrapper = ({ children }: { children: React.ReactNode }) =>
        React.createElement(QueryClientProvider, { client: qc }, children);

      renderHook(() => useRealtimeMessages('conv-789'), { wrapper });

      await act(async () => {
        channelCallback?.({ new: { id: 'm1', body: 'hello' } });
      });

      const cached = qc.getQueryData<{ id: string }[]>(['messages', 'conv-789']);
      expect(cached).toHaveLength(1); // no duplicate
    });

    it('initializes cache with first message when cache is empty', async () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

      const wrapper = ({ children }: { children: React.ReactNode }) =>
        React.createElement(QueryClientProvider, { client: qc }, children);

      renderHook(() => useRealtimeMessages('conv-new'), { wrapper });

      await act(async () => {
        channelCallback?.({ new: { id: 'm1', body: 'first' } });
      });

      const cached = qc.getQueryData<{ id: string }[]>(['messages', 'conv-new']);
      expect(cached).toHaveLength(1);
    });
  });

  describe('cleanup', () => {
    it('removes channel on unmount', () => {
      const { unmount } = renderHook(() => useRealtimeMessages('conv-123'), {
        wrapper: makeWrapper(),
      });

      unmount();
      expect(mockRemoveChannel).toHaveBeenCalledWith(mockChannel);
    });
  });

  describe('CHANNEL_ERROR status', () => {
    it('does not crash when channel errors', () => {
      renderHook(() => useRealtimeMessages('conv-123'), {
        wrapper: makeWrapper(),
      });

      expect(() => {
        subscribeStatusCallback?.('CHANNEL_ERROR');
      }).not.toThrow();
    });
  });
});
