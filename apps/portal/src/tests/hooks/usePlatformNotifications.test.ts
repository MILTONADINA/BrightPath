/**
 * Tests for usePlatformNotifications hook
 * The hook returns simulated data (no external API),
 * so tests focus on data shape and derived statistics.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// Mock date-fns to give deterministic results
vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('date-fns')>();
  return {
    ...actual,
    subDays: actual.subDays,
    format: actual.format,
  };
});

import { usePlatformNotifications } from '@/hooks/usePlatformNotifications';

describe('usePlatformNotifications', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('resolves successfully and returns data', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.isSuccess).toBe(true);
    expect(result.current.data).toBeDefined();
  });

  it('returns notifications array with required fields', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { notifications } = result.current.data!;
    expect(Array.isArray(notifications)).toBe(true);
    expect(notifications.length).toBeGreaterThan(0);

    const first = notifications[0];
    expect(first).toHaveProperty('id');
    expect(first).toHaveProperty('type');
    expect(first).toHaveProperty('subject');
    expect(first).toHaveProperty('recipient');
    expect(first).toHaveProperty('status');
    expect(first).toHaveProperty('sent_at');
  });

  it('notification types are limited to the allowed set', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { notifications } = result.current.data!;
    const allowedTypes = ['email', 'sms', 'push', 'in-app'];
    notifications.forEach((n) => {
      expect(allowedTypes).toContain(n.type);
    });
  });

  it('notification statuses are limited to the allowed set', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { notifications } = result.current.data!;
    const allowedStatuses = ['sent', 'delivered', 'failed', 'opened'];
    notifications.forEach((n) => {
      expect(allowedStatuses).toContain(n.status);
    });
  });

  it('totalSent equals the length of the notifications array', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { notifications, totalSent } = result.current.data!;
    expect(totalSent).toBe(notifications.length);
  });

  it('delivered count matches notifications with delivered or opened status', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { notifications, delivered } = result.current.data!;
    const expected = notifications.filter(
      (n) => n.status === 'delivered' || n.status === 'opened'
    ).length;
    expect(delivered).toBe(expected);
  });

  it('opened count matches notifications with opened status only', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { notifications, opened } = result.current.data!;
    const expected = notifications.filter((n) => n.status === 'opened').length;
    expect(opened).toBe(expected);
  });

  it('failed count matches notifications with failed status', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { notifications, failed } = result.current.data!;
    const expected = notifications.filter((n) => n.status === 'failed').length;
    expect(failed).toBe(expected);
  });

  it('dailyStats has exactly 7 entries (one per day)', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { dailyStats } = result.current.data!;
    expect(dailyStats).toHaveLength(7);
  });

  it('dailyStats entries have date, emails, sms, and push fields', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { dailyStats } = result.current.data!;
    dailyStats.forEach((stat) => {
      expect(stat).toHaveProperty('date');
      expect(stat).toHaveProperty('emails');
      expect(stat).toHaveProperty('sms');
      expect(stat).toHaveProperty('push');
      expect(typeof stat.emails).toBe('number');
      expect(typeof stat.sms).toBe('number');
      expect(typeof stat.push).toBe('number');
    });
  });

  it('failed notifications include an error_message', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { notifications } = result.current.data!;
    const failedNotifs = notifications.filter((n) => n.status === 'failed');
    // At least one failed notification should have an error_message
    expect(failedNotifs.some((n) => n.error_message !== undefined)).toBe(true);
  });
});
