import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/events', () => ({
  createEvent: vi.fn().mockResolvedValue({}),
  updateEvent: vi.fn().mockResolvedValue({}),
  deleteEvent: vi.fn().mockResolvedValue(undefined),
  fetchEvents: vi.fn().mockResolvedValue([]),
  fetchEventById: vi.fn().mockResolvedValue(null),
  rsvpToEvent: vi.fn().mockResolvedValue({}),
  markEventAttendance: vi.fn().mockResolvedValue({}),
  fetchEventAttendees: vi.fn().mockResolvedValue([]),
  getEventStatistics: vi.fn().mockResolvedValue({}),
  fetchUpcomingEvents: vi.fn().mockResolvedValue([]),
  fetchEventsByMonth: vi.fn().mockResolvedValue([]),
  fetchEventsForDateRange: vi.fn().mockResolvedValue([]),
  setEventReminder: vi.fn().mockResolvedValue({}),
  cancelEventReminder: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  useEvents,
  useEvent,
  useUpcomingEvents,
  useEventsByMonth,
  useEventAttendees,
  useEventStatistics,
  useCreateEvent,
  useUpdateEvent,
  useDeleteEvent,
  useRSVPToEvent,
  useMarkEventAttendance,
} from '@/hooks/queries/useEvents';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useEvents hooks', () => {
  it('useEvents returns result', () => {
    const { result } = renderHook(() => useEvents(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useEvent returns result', () => {
    const { result } = renderHook(() => useEvent('e1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUpcomingEvents returns result', () => {
    const { result } = renderHook(() => useUpcomingEvents(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useEventsByMonth returns result', () => {
    const { result } = renderHook(() => useEventsByMonth(2026, 4), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useEventAttendees returns result', () => {
    const { result } = renderHook(() => useEventAttendees('e1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useEventStatistics returns result', () => {
    const { result } = renderHook(() => useEventStatistics('e1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateEvent returns mutation', () => {
    const { result } = renderHook(() => useCreateEvent(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUpdateEvent returns mutation', () => {
    const { result } = renderHook(() => useUpdateEvent(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDeleteEvent returns mutation', () => {
    const { result } = renderHook(() => useDeleteEvent(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useRSVPToEvent returns mutation', () => {
    const { result } = renderHook(() => useRSVPToEvent(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useMarkEventAttendance returns mutation', () => {
    const { result } = renderHook(() => useMarkEventAttendance(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
