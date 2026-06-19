/**
 * Tests for usePlatformNotifications hook.
 *
 * The hook now consumes the REAL backend endpoint GET /notifications/sent
 * (via backendApi) and maps the SentNotificationDto rows into the
 * PlatformNotifications view model. It no longer fabricates records — when the
 * backend returns an empty list the hook surfaces an honest empty state
 * (zeroed counts, a flat 7-day series). These tests mock the API module and
 * assert the hook faithfully consumes both real rows and the empty case.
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

// The hook fetches GET /notifications/sent through backendApi. Mock the API so
// we control exactly what the backend returns and can assert the mapping.
const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { usePlatformNotifications } from '@/hooks/usePlatformNotifications';

// A representative slice of the backend SentNotificationDto shape.
const sampleSentRows = [
  {
    id: 'n1',
    title: 'Welcome email',
    type: 'email',
    is_read: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 'n2',
    message: 'SMS code',
    type: 'sms',
    is_read: false,
    created_at: new Date().toISOString(),
  },
  {
    id: 'n3',
    title: 'Push ping',
    type: 'push',
    is_read: false,
    created_at: new Date().toISOString(),
  },
];

describe('usePlatformNotifications', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: sampleSentRows });
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('calls the real GET /notifications/sent endpoint and resolves', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockGet).toHaveBeenCalledWith('/notifications/sent');
    expect(result.current.isSuccess).toBe(true);
    expect(result.current.data).toBeDefined();
  });

  it('maps backend rows into notifications with the required fields', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { notifications } = result.current.data!;
    expect(Array.isArray(notifications)).toBe(true);
    expect(notifications).toHaveLength(sampleSentRows.length);

    const first = notifications[0];
    expect(first).toHaveProperty('id', 'n1');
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

  it('maps read state to opened/delivered status', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { notifications } = result.current.data!;
    // is_read true -> opened, false -> delivered (no fabricated 'sent'/'failed').
    expect(notifications.find((n) => n.id === 'n1')!.status).toBe('opened');
    expect(notifications.find((n) => n.id === 'n2')!.status).toBe('delivered');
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

  it('surfaces an honest empty state when the backend returns no rows', async () => {
    mockGet.mockResolvedValueOnce({ data: [] });
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { notifications, totalSent, delivered, opened, failed, dailyStats } =
      result.current.data!;
    // No fabricated records: empty list, zeroed counts, flat 7-day series.
    expect(notifications).toHaveLength(0);
    expect(totalSent).toBe(0);
    expect(delivered).toBe(0);
    expect(opened).toBe(0);
    expect(failed).toBe(0);
    expect(dailyStats).toHaveLength(7);
    dailyStats.forEach((s) => {
      expect(s.emails).toBe(0);
      expect(s.sms).toBe(0);
      expect(s.push).toBe(0);
    });
  });
});
