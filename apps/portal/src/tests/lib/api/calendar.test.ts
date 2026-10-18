/**
 * Tests for lib/api/calendar.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();
const mockPut = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
    put: (...args: unknown[]) => mockPut(...args),
  },
}));

import {
  fetchCalendarEvents,
  fetchEventById,
  fetchUpcomingEvents,
  fetchHolidays,
  createCalendarEvent,
  updateCalendarEvent,
  duplicateEvent,
  deleteCalendarEvent,
  getEventStats,
  fetchCalendarSettings,
  saveCalendarSettings,
  fetchStudentUpcomingEvents,
  fetchEventAttendees,
  addEventAttendees,
  createAcademicYearCalendar,
  checkCalendarConflicts,
} from '@/lib/api/calendar';

const sampleEvent = {
  id: 'ev1',
  tenant_id: 't1',
  title: 'Sports Day',
  event_type: 'sports' as const,
  start_date: '2026-02-01',
  end_date: '2026-02-01',
  all_day: true,
  target_audience: 'all' as const,
  is_recurring: false,
  created_by: 'user1',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('api/calendar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: sampleEvent });
    mockPatch.mockResolvedValue({ data: {} });
    mockPut.mockResolvedValue({ data: sampleEvent });
    mockDelete.mockResolvedValue({});
  });

  // ---- Fetch ----

  it('fetchCalendarEvents calls GET /calendar/events', async () => {
    mockGet.mockResolvedValue({ data: [sampleEvent] });
    const result = await fetchCalendarEvents({ startDate: '2026-01-01', endDate: '2026-12-31' });
    expect(mockGet).toHaveBeenCalledWith('/calendar/events', {
      params: { startDate: '2026-01-01', endDate: '2026-12-31', type: undefined },
    });
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('Sports Day');
  });

  it('fetchCalendarEvents with eventType filter', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchCalendarEvents({ eventType: 'holiday' });
    expect(mockGet).toHaveBeenCalledWith('/calendar/events', {
      params: { startDate: undefined, endDate: undefined, type: 'holiday' },
    });
  });

  it('fetchEventById calls GET /calendar/events/:id', async () => {
    mockGet.mockResolvedValue({ data: sampleEvent });
    const result = await fetchEventById('ev1');
    expect(mockGet).toHaveBeenCalledWith('/calendar/events/ev1');
    expect(result.id).toBe('ev1');
  });

  it('fetchEventById throws when event not found', async () => {
    mockGet.mockResolvedValue({ data: null });
    await expect(fetchEventById('nonexistent')).rejects.toThrow('Event nonexistent not found');
  });

  it('fetchUpcomingEvents calls GET /calendar/events/upcoming', async () => {
    mockGet.mockResolvedValue({ data: [sampleEvent] });
    const result = await fetchUpcomingEvents();
    expect(mockGet).toHaveBeenCalledWith('/calendar/events/upcoming', { params: { limit: 10 } });
    expect(result).toHaveLength(1);
  });

  it('fetchHolidays calls GET /calendar/events with type=holiday', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchHolidays('2026-01-01', '2026-12-31');
    expect(mockGet).toHaveBeenCalledWith('/calendar/events', {
      params: { startDate: '2026-01-01', endDate: '2026-12-31', type: 'holiday' },
    });
  });

  // ---- Mutations ----

  it('createCalendarEvent calls POST /calendar/events', async () => {
    mockPost.mockResolvedValue({ data: sampleEvent });
    const result = await createCalendarEvent(
      {
        title: 'Sports Day',
        event_type: 'sports',
        start_date: '2026-02-01',
        end_date: '2026-02-01',
        all_day: true,
      },
      'user1',
      't1'
    );
    expect(mockPost).toHaveBeenCalledWith(
      '/calendar/events',
      expect.objectContaining({ title: 'Sports Day', allDay: true })
    );
    expect(result.title).toBe('Sports Day');
  });

  it('createCalendarEvent omits keys the DTO whitelist forbids (no 400)', async () => {
    mockPost.mockResolvedValue({ data: sampleEvent });
    await createCalendarEvent(
      {
        title: 'Sports Day',
        event_type: 'sports',
        start_date: '2026-02-01',
        end_date: '2026-02-01',
        all_day: false,
        start_time: '09:00',
        end_time: '10:00',
        target_audience: 'staff',
        color: '#ff0000',
      },
      'user1',
      't1'
    );
    const body = mockPost.mock.calls[0][1];
    // forbidNonWhitelisted would 400 if any of these reach the backend
    expect(body).not.toHaveProperty('startTime');
    expect(body).not.toHaveProperty('endTime');
    expect(body).not.toHaveProperty('targetAudience');
    expect(body).not.toHaveProperty('color');
    // whitelisted fields must still be sent
    expect(body).toMatchObject({
      title: 'Sports Day',
      type: 'sports',
      startDate: '2026-02-01',
      endDate: '2026-02-01',
      allDay: false,
    });
  });

  it('updateCalendarEvent calls PUT /calendar/events/:id', async () => {
    mockPut.mockResolvedValue({ data: { ...sampleEvent, title: 'Updated Sports Day' } });
    const result = await updateCalendarEvent('ev1', { title: 'Updated Sports Day' });
    expect(mockPut).toHaveBeenCalledWith(
      '/calendar/events/ev1',
      expect.objectContaining({ title: 'Updated Sports Day' })
    );
    expect(result.title).toBe('Updated Sports Day');
  });

  it('updateCalendarEvent omits DTO-forbidden keys even when supplied', async () => {
    mockPut.mockResolvedValue({ data: sampleEvent });
    await updateCalendarEvent('ev1', {
      title: 'Edited',
      start_time: '08:00',
      end_time: '09:00',
      target_audience: 'parents',
      color: '#00ff00',
    });
    const body = mockPut.mock.calls[0][1];
    expect(body).not.toHaveProperty('startTime');
    expect(body).not.toHaveProperty('endTime');
    expect(body).not.toHaveProperty('targetAudience');
    expect(body).not.toHaveProperty('color');
    expect(body).toMatchObject({ title: 'Edited' });
  });

  it('deleteCalendarEvent calls DELETE /calendar/events/:id', async () => {
    await deleteCalendarEvent('ev1');
    expect(mockDelete).toHaveBeenCalledWith('/calendar/events/ev1');
  });

  it('duplicates an @db.Date range without shifting its calendar labels', async () => {
    mockGet.mockResolvedValue({
      data: {
        ...sampleEvent,
        start_date: '2026-03-10T00:00:00.000Z',
        end_date: '2026-03-12T00:00:00.000Z',
      },
    });

    await duplicateEvent('ev1', '2026-03-20');

    expect(mockPost).toHaveBeenCalledWith('/calendar/events', expect.objectContaining({
      startDate: '2026-03-20',
      endDate: '2026-03-22',
    }));
  });

  // ---- Stats ----

  it('getEventStats returns totals by type', async () => {
    mockGet.mockResolvedValue({
      data: [
        { ...sampleEvent, event_type: 'sports' },
        { ...sampleEvent, id: 'ev2', event_type: 'sports' },
        { ...sampleEvent, id: 'ev3', event_type: 'holiday' },
      ],
    });
    const result = await getEventStats();
    expect(result.total).toBe(3);
    expect(result.byType['sports']).toBe(2);
    expect(result.byType['holiday']).toBe(1);
  });

  // ---- Calendar Settings ----

  it('fetchCalendarSettings returns settings on success', async () => {
    mockGet.mockResolvedValue({
      data: { id: 'cs1', tenant_id: 't1', country_code: 'KE', weekend_days: [0, 6], work_week_start: 1, academic_year_start_month: 1 },
    });
    const result = await fetchCalendarSettings('t1');
    expect(mockGet).toHaveBeenCalledWith('/calendar/settings');
    expect(result!.country_code).toBe('KE');
  });

  it('INV-TRUTH-001: fetchCalendarSettings propagates an error instead of defaulting settings', async () => {
    mockGet.mockRejectedValue(new Error('Not found'));
    await expect(fetchCalendarSettings('t1')).rejects.toThrow('Not found');
  });

  it('saveCalendarSettings calls PATCH /calendar/settings', async () => {
    mockPatch.mockResolvedValue({});
    await saveCalendarSettings('t1', {
      weekend_days: [0, 6],
      work_week_start: 1,
      academic_year_start_month: 9,
    });
    expect(mockPatch).toHaveBeenCalledWith('/calendar/settings', {
      weekend_days: [0, 6],
      work_week_start: 1,
      academic_year_start_month: 9,
    });
  });

  // ---- Student Events ----

  it('fetchStudentUpcomingEvents calls GET /calendar/events/upcoming', async () => {
    mockGet.mockResolvedValue({ data: [sampleEvent] });
    const result = await fetchStudentUpcomingEvents('s1', 't1', 5);
    expect(mockGet).toHaveBeenCalledWith('/calendar/events/upcoming', { params: { limit: 5 } });
    expect(result).toHaveLength(1);
  });

  // ---- Attendees ----

  it('fetchEventAttendees calls GET /calendar/events/:id/attendees', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'att1', event_id: 'ev1' }], meta: { page: 1, limit: 100, total: 1, hasMore: false }, statistics: { totalInvited: 1, attending: 0, declined: 0, checkedIn: 0 } } });
    const result = await fetchEventAttendees('ev1');
    expect(mockGet).toHaveBeenCalledWith('/calendar/events/ev1/attendees', { params: { page: 1, limit: 100 } });
    expect(result).toHaveLength(1);
  });

  it('addEventAttendees calls POST /calendar/events/:id/attendees', async () => {
    mockPost.mockResolvedValue({ data: [{ id: 'att1' }] });
    const result = await addEventAttendees('ev1', 't1', [
      { user_id: 'u1', attendee_type: 'staff', response_status: null, responded_at: null },
    ]);
    expect(mockPost).toHaveBeenCalledWith(
      '/calendar/events/ev1/attendees',
      expect.objectContaining({ attendees: expect.any(Array) })
    );
    expect(result).toHaveLength(1);
  });

  // ---- Academic Year Calendar ----

  it('createAcademicYearCalendar calls POST /calendar/academic-year', async () => {
    mockPost.mockResolvedValue({});
    await createAcademicYearCalendar({
      name: '2026/2027',
      startDate: '2026-01-06',
      endDate: '2026-11-30',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/calendar/academic-year',
      expect.objectContaining({ name: '2026/2027' })
    );
  });

  // ---- Conflict Checking ----

  it('checkCalendarConflicts calls POST /calendar/conflicts/check', async () => {
    mockPost.mockResolvedValue({ data: { conflicts: [] } });
    const result = await checkCalendarConflicts('2026-02-01', '2026-02-02', ['u1', 'u2']);
    expect(mockPost).toHaveBeenCalledWith('/calendar/conflicts/check', {
      startDate: '2026-02-01',
      endDate: '2026-02-02',
      attendees: ['u1', 'u2'],
    });
    expect(result).toEqual({ conflicts: [] });
  });
});
