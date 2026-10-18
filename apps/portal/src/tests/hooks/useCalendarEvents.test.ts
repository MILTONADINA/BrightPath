import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi
      .fn()
      .mockResolvedValue({
        data: {
          id: 'evt-1',
          tenantId: 't1',
          getCurrentTenantId: () => 't1',
          title: 'Test',
          startDate: new Date(),
          endDate: new Date(),
          type: 'academic',
        },
      }),
    put: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/lib/api/calendar', () => ({
  fetchCalendarSettings: vi.fn().mockResolvedValue(null),
  saveCalendarSettings: vi.fn().mockResolvedValue(undefined),
  fetchStudentUpcomingEvents: vi.fn().mockResolvedValue([]),
  fetchEventAttendees: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useCalendarEvents,
  useCalendarSettings,
  useCreateCalendarEvent,
  useUpdateCalendarEvent,
  useDeleteCalendarEvent,
  useStudentUpcomingEvents,
  useSaveCalendarSettings,
  useEventAttendees,
  useAddEventAttendees,
} from '@/hooks/useCalendarEvents';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCalendarEvents — query hooks', () => {
  it('useCalendarEvents returns query object', () => {
    const { result } = renderHook(() => useCalendarEvents(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useCalendarEvents accepts date range', () => {
    const { result } = renderHook(
      () => useCalendarEvents('2026-01-01', '2026-12-31'),
      { wrapper },
    );
    expect(result.current).toBeDefined();
  });

  it('maps persisted meeting and calendar preferences on reload', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    const getMock = backendApi.get as unknown as ReturnType<typeof vi.fn>;
    getMock.mockResolvedValueOnce({
      data: [
        {
          id: 'event-1',
          tenantId: 't1',
          title: 'Meeting',
          type: 'meeting',
          startDate: '2026-07-01',
          endDate: '2026-07-01',
          metadata: { meeting_url: 'https://zoom.us/j/1' },
          meetingPlatform: 'zoom',
          syncToCalendar: false,
          reminderEnabled: false,
          reminderHoursBefore: 24,
        },
      ],
    });
    const { result } = renderHook(() => useCalendarEvents(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(result.current.data?.[0]).toMatchObject({
      meeting_url: 'https://zoom.us/j/1',
      meeting_platform: 'zoom',
      sync_to_calendar: false,
      reminder_enabled: false,
      reminder_hours_before: 24,
    });
  });

  it('useCalendarSettings returns query object', () => {
    const { result } = renderHook(() => useCalendarSettings(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useStudentUpcomingEvents returns query object', () => {
    const { result } = renderHook(() => useStudentUpcomingEvents('student-1'), {
      wrapper,
    });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useStudentUpcomingEvents is disabled when no studentId', () => {
    const { result } = renderHook(() => useStudentUpcomingEvents(''), {
      wrapper,
    });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useEventAttendees returns query object', () => {
    const { result } = renderHook(() => useEventAttendees('evt-1'), {
      wrapper,
    });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useEventAttendees is disabled when no eventId', () => {
    const { result } = renderHook(() => useEventAttendees(undefined), {
      wrapper,
    });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCalendarEvents — mutation hooks', () => {
  it('useCreateCalendarEvent returns mutation', () => {
    const { result } = renderHook(() => useCreateCalendarEvent(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('POSTs only whitelisted CreateCalendarEventDto fields — no top-level tenantId/recurrence (R26-02)', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    const postMock = backendApi.post as unknown as ReturnType<typeof vi.fn>;
    postMock.mockClear();
    const { result } = renderHook(() => useCreateCalendarEvent(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        title: 'PTA Meeting',
        event_type: 'meeting',
        start_date: '2026-07-01',
        end_date: '2026-07-01',
        recurrence_rule: JSON.stringify({ freq: 'WEEKLY' }),
        meeting_platform: 'zoom',
        sync_to_calendar: false,
        reminder_enabled: false,
        reminder_hours_before: 24,
      } as never);
    });

    expect(postMock).toHaveBeenCalledWith(
      '/calendar/events',
      expect.any(Object),
    );
    const body = postMock.mock.calls[0][1] as Record<string, unknown>;
    // forbidNonWhitelisted 400s on any non-DTO key — tenantId (JWT-derived) and
    // recurrence must NOT be top-level; recurrence rides inside metadata.
    expect(body).not.toHaveProperty('tenantId');
    expect(body).not.toHaveProperty('recurrence');
    // R121-35 / INV-TIME-001: Axios must receive calendar labels, not Date
    // objects whose JSON serialization depends on a viewer-local instant.
    expect(body.startDate).toBe('2026-07-01');
    expect(body.endDate).toBe('2026-07-01');
    expect(body).toMatchObject({
      meetingPlatform: 'zoom',
      syncToCalendar: false,
      reminderEnabled: false,
      reminderHoursBefore: 24,
    });
    expect((body.metadata as Record<string, unknown>).recurrence).toEqual({
      freq: 'WEEKLY',
    });
  });

  it('useUpdateCalendarEvent returns mutation', () => {
    const { result } = renderHook(() => useUpdateCalendarEvent(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useDeleteCalendarEvent returns mutation', () => {
    const { result } = renderHook(() => useDeleteCalendarEvent(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useSaveCalendarSettings returns mutation', () => {
    const { result } = renderHook(() => useSaveCalendarSettings(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useAddEventAttendees returns mutation', () => {
    const { result } = renderHook(() => useAddEventAttendees(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });
});
