import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    profile: { id: 'user-1', tenant_id: 'tenant-abc' },
  })),
}));

let tableCallback: ((payload: unknown) => void) | null = null;

const { mockUnsubscribe, mockChannel } = vi.hoisted(() => ({
  mockUnsubscribe: vi.fn(),
  mockChannel: { id: 'table-channel' },
}));

vi.mock('@/lib/api/realtime', () => ({
  subscribeToTableChanges: vi.fn(
    (_table: string, _filter: unknown, cb: (p: unknown) => void) => {
      tableCallback = cb;
      return mockChannel;
    }
  ),
  unsubscribe: mockUnsubscribe,
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

import { useRealtimeSync } from '@/hooks/useRealtimeSync';
import { useAuth } from '@/contexts/AuthContext';
import { subscribeToTableChanges } from '@/lib/api/realtime';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useRealtimeSync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tableCallback = null;
    vi.mocked(useAuth).mockReturnValue({
      profile: { id: 'user-1', tenant_id: 'tenant-abc' },
    } as never);
    // Re-apply after clearAllMocks
    vi.mocked(subscribeToTableChanges).mockImplementation(
      (_table: string, _filter: unknown, cb: (p: unknown) => void) => {
        tableCallback = cb;
        return mockChannel;
      }
    );
  });

  describe('when no profile/tenant_id', () => {
    it('does not subscribe without tenant_id', () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      renderHook(() => useRealtimeSync('students', ['students']), {
        wrapper: makeWrapper(),
      });

      expect(subscribeToTableChanges).not.toHaveBeenCalled();
    });
  });

  describe('when profile is present', () => {
    it('subscribes to the specified table', () => {
      renderHook(() => useRealtimeSync('attendance', ['attendance']), {
        wrapper: makeWrapper(),
      });

      expect(subscribeToTableChanges).toHaveBeenCalledWith(
        'attendance',
        undefined,
        expect.any(Function)
      );
    });
  });

  describe('INSERT event handling', () => {
    it('appends new item to array cache', async () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      qc.setQueryData(['students'], [{ id: 's1', name: 'Alice', tenant_id: 'tenant-abc' }]);

      const wrapper = ({ children }: { children: React.ReactNode }) =>
        React.createElement(QueryClientProvider, { client: qc }, children);

      renderHook(() => useRealtimeSync('students', ['students']), { wrapper });

      await act(async () => {
        tableCallback?.({
          eventType: 'INSERT',
          new: { id: 's2', name: 'Bob', tenant_id: 'tenant-abc' },
          old: {},
        });
      });

      const cached = qc.getQueryData<{ id: string }[]>(['students']);
      expect(cached?.find((s) => s.id === 's2')).toBeTruthy();
    });

    it('blocks INSERT from different tenant', async () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      qc.setQueryData(['students'], [{ id: 's1', tenant_id: 'tenant-abc' }]);

      const wrapper = ({ children }: { children: React.ReactNode }) =>
        React.createElement(QueryClientProvider, { client: qc }, children);

      renderHook(() => useRealtimeSync('students', ['students']), { wrapper });

      await act(async () => {
        tableCallback?.({
          eventType: 'INSERT',
          new: { id: 's99', name: 'Hacker', tenant_id: 'other-tenant' },
          old: {},
        });
      });

      const cached = qc.getQueryData<{ id: string }[]>(['students']);
      expect(cached?.find((s) => s.id === 's99')).toBeFalsy();
    });
  });

  describe('UPDATE event handling', () => {
    it('updates existing item in array cache', async () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      qc.setQueryData(['students'], [
        { id: 's1', name: 'Alice', tenant_id: 'tenant-abc' },
      ]);

      const wrapper = ({ children }: { children: React.ReactNode }) =>
        React.createElement(QueryClientProvider, { client: qc }, children);

      renderHook(() => useRealtimeSync('students', ['students']), { wrapper });

      await act(async () => {
        tableCallback?.({
          eventType: 'UPDATE',
          new: { id: 's1', name: 'Alice Updated', tenant_id: 'tenant-abc' },
          old: { id: 's1' },
        });
      });

      const cached = qc.getQueryData<{ id: string; name: string }[]>(['students']);
      expect(cached?.find((s) => s.id === 's1')?.name).toBe('Alice Updated');
    });
  });

  describe('DELETE event handling', () => {
    it('removes item from array cache', async () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      qc.setQueryData(['students'], [
        { id: 's1', tenant_id: 'tenant-abc' },
        { id: 's2', tenant_id: 'tenant-abc' },
      ]);

      const wrapper = ({ children }: { children: React.ReactNode }) =>
        React.createElement(QueryClientProvider, { client: qc }, children);

      renderHook(() => useRealtimeSync('students', ['students']), { wrapper });

      await act(async () => {
        tableCallback?.({
          eventType: 'DELETE',
          new: {},
          old: { id: 's1', tenant_id: 'tenant-abc' },
        });
      });

      const cached = qc.getQueryData<{ id: string }[]>(['students']);
      expect(cached?.find((s) => s.id === 's1')).toBeFalsy();
      expect(cached?.find((s) => s.id === 's2')).toBeTruthy();
    });
  });

  describe('cleanup', () => {
    it('unsubscribes on unmount', () => {
      const { unmount } = renderHook(
        () => useRealtimeSync('students', ['students']),
        { wrapper: makeWrapper() }
      );

      unmount();
      expect(mockUnsubscribe).toHaveBeenCalledWith(mockChannel);
    });
  });

  describe('subscription stability', () => {
    it('does not resubscribe on re-render when an inline queryKey has the same content', () => {
      const { rerender } = renderHook(
        // Fresh inline array on every render — same content, new reference.
        () => useRealtimeSync('students', ['students']),
        { wrapper: makeWrapper() }
      );

      expect(subscribeToTableChanges).toHaveBeenCalledTimes(1);

      rerender();
      rerender();

      // Memoized queryKey keeps the effect deps stable, so no resubscribe.
      expect(subscribeToTableChanges).toHaveBeenCalledTimes(1);
      expect(mockUnsubscribe).not.toHaveBeenCalled();
    });

    it('resubscribes when the queryKey content changes', () => {
      const { rerender } = renderHook(
        ({ key }: { key: string[] }) => useRealtimeSync('students', key),
        {
          wrapper: makeWrapper(),
          initialProps: { key: ['students'] },
        }
      );

      expect(subscribeToTableChanges).toHaveBeenCalledTimes(1);

      rerender({ key: ['students', 'archived'] });

      // Different content => effect re-runs => old channel torn down, new sub.
      expect(mockUnsubscribe).toHaveBeenCalledWith(mockChannel);
      expect(subscribeToTableChanges).toHaveBeenCalledTimes(2);
    });
  });
});
