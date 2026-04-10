/**
 * Tests for lib/api/realtime.ts
 *
 * Note: realtime.ts uses Supabase client directly (not backendApi).
 * It is mocked via '@/integrations/supabase/client'.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockSubscribe = vi.fn();
const mockOn = vi.fn();
const mockChannel = vi.fn();
const mockRemoveChannel = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    channel: (...args: unknown[]) => mockChannel(...args),
    removeChannel: (...args: unknown[]) => mockRemoveChannel(...args),
  },
}));

import {
  subscribeToTableChanges,
  subscribeToNotifications,
  unsubscribe,
} from '@/lib/api/realtime';

describe('api/realtime', () => {
  const fakeChannel = { id: 'ch1' };

  beforeEach(() => {
    vi.clearAllMocks();
    mockSubscribe.mockReturnValue(fakeChannel);
    mockOn.mockReturnValue({ subscribe: mockSubscribe });
    mockChannel.mockReturnValue({ on: mockOn });
  });

  // ---- subscribeToTableChanges ----

  it('subscribeToTableChanges creates a channel named <table>-changes', () => {
    subscribeToTableChanges('students', undefined, vi.fn());
    expect(mockChannel).toHaveBeenCalledWith('students-changes');
  });

  it('subscribeToTableChanges calls .on with postgres_changes event', () => {
    const cb = vi.fn();
    subscribeToTableChanges('attendance', undefined, cb);
    expect(mockOn).toHaveBeenCalledWith(
      'postgres_changes',
      expect.objectContaining({ table: 'attendance', schema: 'public' }),
      cb
    );
  });

  it('subscribeToTableChanges applies filter when provided', () => {
    const cb = vi.fn();
    subscribeToTableChanges('grades', { tenant_id: 't1' }, cb);
    expect(mockOn).toHaveBeenCalledWith(
      'postgres_changes',
      expect.objectContaining({ filter: 'tenant_id=eq.t1' }),
      cb
    );
  });

  it('subscribeToTableChanges passes undefined filter when none provided', () => {
    const cb = vi.fn();
    subscribeToTableChanges('classes', undefined, cb);
    const callArgs = mockOn.mock.calls[0][1] as Record<string, unknown>;
    expect(callArgs.filter).toBeUndefined();
  });

  it('subscribeToTableChanges returns the channel from subscribe()', () => {
    const result = subscribeToTableChanges('students', undefined, vi.fn());
    expect(result).toBe(fakeChannel);
  });

  // ---- subscribeToNotifications ----

  it('subscribeToNotifications creates a notifications-realtime channel', () => {
    subscribeToNotifications('u1', vi.fn());
    expect(mockChannel).toHaveBeenCalledWith('notifications-realtime');
  });

  it('subscribeToNotifications subscribes to INSERT events on notifications table', () => {
    const cb = vi.fn();
    subscribeToNotifications('u42', cb);
    expect(mockOn).toHaveBeenCalledWith(
      'postgres_changes',
      expect.objectContaining({
        event: 'INSERT',
        table: 'notifications',
        filter: 'recipient_id=eq.u42',
      }),
      cb
    );
  });

  it('subscribeToNotifications returns channel', () => {
    const result = subscribeToNotifications('u1', vi.fn());
    expect(result).toBe(fakeChannel);
  });

  // ---- unsubscribe ----

  it('unsubscribe calls supabase.removeChannel with the given channel', () => {
    unsubscribe(fakeChannel as never);
    expect(mockRemoveChannel).toHaveBeenCalledWith(fakeChannel);
  });
});
