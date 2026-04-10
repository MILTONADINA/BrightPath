import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: { id: 'evt-1', tenantId: 't1', title: 'Test', startDate: new Date(), endDate: new Date(), type: 'academic' } }),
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
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });

  it('useCalendarSettings returns query object', () => {
    const { result } = renderHook(() => useCalendarSettings(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useStudentUpcomingEvents returns query object', () => {
    const { result } = renderHook(() => useStudentUpcomingEvents('student-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useStudentUpcomingEvents is disabled when no studentId', () => {
    const { result } = renderHook(() => useStudentUpcomingEvents(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useEventAttendees returns query object', () => {
    const { result } = renderHook(() => useEventAttendees('evt-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useEventAttendees is disabled when no eventId', () => {
    const { result } = renderHook(() => useEventAttendees(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCalendarEvents — mutation hooks', () => {
  it('useCreateCalendarEvent returns mutation', () => {
    const { result } = renderHook(() => useCreateCalendarEvent(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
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
