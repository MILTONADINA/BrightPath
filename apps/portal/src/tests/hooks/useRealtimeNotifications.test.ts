import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

let notificationCallback: ((payload: unknown) => void) | null = null;

const { mockUnsubscribe, mockChannel } = vi.hoisted(() => ({
  mockUnsubscribe: vi.fn(),
  mockChannel: { id: 'notifications-channel' },
}));

vi.mock('@/lib/api/realtime', () => ({
  subscribeToNotifications: vi.fn((_userId: string, cb: (p: unknown) => void) => {
    notificationCallback = cb;
    return mockChannel;
  }),
  unsubscribe: mockUnsubscribe,
}));

import { useRealtimeNotifications } from '@/hooks/useRealtimeNotifications';
import { toast } from 'sonner';
import { subscribeToNotifications } from '@/lib/api/realtime';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useRealtimeNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    notificationCallback = null;
    // Re-apply implementation after clearAllMocks
    vi.mocked(subscribeToNotifications).mockImplementation(
      (_userId: string, cb: (p: unknown) => void) => {
        notificationCallback = cb;
        return mockChannel;
      }
    );
  });

  describe('when userId is undefined', () => {
    it('does not subscribe', () => {
      renderHook(() => useRealtimeNotifications(undefined), {
        wrapper: makeWrapper(),
      });

      expect(subscribeToNotifications).not.toHaveBeenCalled();
    });
  });

  describe('when userId is provided', () => {
    it('subscribes to notifications for that user', () => {
      renderHook(() => useRealtimeNotifications('user-123'), {
        wrapper: makeWrapper(),
      });

      expect(subscribeToNotifications).toHaveBeenCalledWith(
        'user-123',
        expect.any(Function)
      );
    });

    it('shows toast on new notification with subject', async () => {
      renderHook(() => useRealtimeNotifications('user-456'), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        notificationCallback?.({
          new: { subject: 'Assignment due', body: 'Your assignment is due tomorrow.' },
        });
      });

      expect(toast.info).toHaveBeenCalledWith(
        'Assignment due',
        expect.objectContaining({ description: expect.any(String) })
      );
    });

    it('falls back to "New notification" when subject is missing', async () => {
      renderHook(() => useRealtimeNotifications('user-456'), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        notificationCallback?.({ new: { body: 'Some message' } });
      });

      expect(toast.info).toHaveBeenCalledWith(
        'New notification',
        expect.any(Object)
      );
    });

    it('truncates body to 100 characters in toast description', async () => {
      const longBody = 'A'.repeat(200);

      renderHook(() => useRealtimeNotifications('user-456'), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        notificationCallback?.({ new: { subject: 'Alert', body: longBody } });
      });

      const callArgs = vi.mocked(toast.info).mock.calls[0];
      const options = callArgs[1] as { description?: string };
      expect(options.description?.length).toBeLessThanOrEqual(100);
    });

    it('invalidates notifications query on new message', async () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

      const wrapper = ({ children }: { children: React.ReactNode }) =>
        React.createElement(QueryClientProvider, { client: qc }, children);

      renderHook(() => useRealtimeNotifications('user-789'), { wrapper });

      await act(async () => {
        notificationCallback?.({ new: { subject: 'Hi', body: 'Hello' } });
      });

      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['notifications'] })
      );
    });
  });

  describe('cleanup', () => {
    it('unsubscribes on unmount', () => {
      const { unmount } = renderHook(
        () => useRealtimeNotifications('user-999'),
        { wrapper: makeWrapper() }
      );

      unmount();
      expect(mockUnsubscribe).toHaveBeenCalledWith(mockChannel);
    });

    it('does not unsubscribe when userId was undefined', () => {
      const { unmount } = renderHook(
        () => useRealtimeNotifications(undefined),
        { wrapper: makeWrapper() }
      );

      unmount();
      expect(mockUnsubscribe).not.toHaveBeenCalled();
    });
  });

  describe('userId change', () => {
    it('re-subscribes when userId changes', () => {
      const { rerender } = renderHook(
        ({ uid }: { uid: string | undefined }) => useRealtimeNotifications(uid),
        { wrapper: makeWrapper(), initialProps: { uid: 'user-a' } }
      );

      rerender({ uid: 'user-b' });

      expect(subscribeToNotifications).toHaveBeenCalledTimes(2);
      expect(subscribeToNotifications).toHaveBeenLastCalledWith(
        'user-b',
        expect.any(Function)
      );
    });
  });
});
