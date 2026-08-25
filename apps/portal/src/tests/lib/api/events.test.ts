import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockPut = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    put: (...args: unknown[]) => mockPut(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchEvents,
  fetchEventById,
  createEvent,
  updateEvent,
  deleteEvent,
  rsvpToEvent,
  fetchEventAttendees,
  getEventStatistics,
  fetchUpcomingEvents,
  fetchEventsByMonth,
} from '@/lib/api/events';

describe('api/events', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'e1', title: 'Event', type: 'event', startDate: '2026-08-20', endDate: '2026-08-20' } });
    mockPatch.mockResolvedValue({ data: { id: 'e1' } });
    mockPut.mockResolvedValue({ data: { id: 'e1' } });
    mockDelete.mockResolvedValue({ data: undefined });
  });

  describe('fetchEvents', () => {
    it('calls GET /calendar/events', async () => {
      await fetchEvents();
      expect(mockGet).toHaveBeenCalledWith('/calendar/events', { params: {} });
    });

    it('passes filter params', async () => {
      await fetchEvents({ eventType: 'academic', isPublished: true });
      expect(mockGet).toHaveBeenCalledWith('/calendar/events', {
        params: { eventType: 'academic', isPublished: true },
      });
    });

    it('returns data array', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'e1', tenantId: 't1', title: 'Sports Day', type: 'sports', startDate: '2026-08-20T00:00:00.000Z', endDate: '2026-08-21T00:00:00.000Z', allDay: true }] });
      const result = await fetchEvents();
      expect(result).toEqual([expect.objectContaining({
        id: 'e1', tenant_id: 't1', title: 'Sports Day', event_type: 'sports',
        start_date: '2026-08-20', end_date: '2026-08-21',
      })]);
      expect(result[0]).not.toHaveProperty('startDate');
    });
  });

  describe('fetchEventById', () => {
    it('calls GET /calendar/events/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'e1', title: 'Event', type: 'meeting', startDate: '2026-08-20', endDate: '2026-08-20' } });
      const result = await fetchEventById('e1');
      expect(mockGet).toHaveBeenCalledWith('/calendar/events/e1');
      expect(result).toEqual(expect.objectContaining({ id: 'e1', event_type: 'meeting' }));
    });
  });

  describe('createEvent', () => {
    it('maps the snake_case input to the CreateCalendarEventDto contract', async () => {
      const input = {
        organization_id: 'org1',
        title: 'Annual Day',
        description: 'School celebration',
        event_type: 'cultural' as const,
        start_date: '2026-05-01',
        end_date: '2026-05-01',
        location: 'Main Hall',
      };
      await createEvent(input);
      expect(mockPost).toHaveBeenCalledWith('/calendar/events', {
        title: 'Annual Day',
        description: 'School celebration',
        startDate: '2026-05-01',
        endDate: '2026-05-01',
        type: 'cultural',
        location: 'Main Hall',
        metadata: { organization_id: 'org1' },
      });
    });

    it('falls back to the generic event type for portal-only types', async () => {
      await createEvent({
        organization_id: 'org1',
        title: 'PTA Night',
        event_type: 'parent_teacher',
        start_date: '2026-06-01',
        end_date: '2026-06-01',
      });
      const [, body] = mockPost.mock.calls[0];
      expect(body.type).toBe('meeting');
      expect(body.startDate).toBe('2026-06-01');
      expect(body.endDate).toBe('2026-06-01');
      // No raw snake_case keys leak into the whitelisted DTO body.
      expect(body).not.toHaveProperty('start_date');
      expect(body).not.toHaveProperty('event_type');
      expect(body).not.toHaveProperty('organization_id');
    });

    it('maps the unknown "other" type to the generic event type', async () => {
      await createEvent({
        organization_id: 'org1',
        title: 'Misc',
        event_type: 'other',
        start_date: '2026-07-01',
        end_date: '2026-07-01',
      });
      const [, body] = mockPost.mock.calls[0];
      expect(body.type).toBe('event');
    });

    it('returns created event', async () => {
      mockPost.mockResolvedValue({ data: { id: 'e2', title: 'Annual Day', type: 'cultural', startDate: '2026-05-01', endDate: '2026-05-01' } });
      const result = await createEvent({
        organization_id: 'org1',
        title: 'Annual Day',
        event_type: 'cultural',
        start_date: '2026-05-01',
        end_date: '2026-05-01',
      });
      expect(result.id).toBe('e2');
    });
  });

  describe('updateEvent', () => {
    it('calls PUT /calendar/events/:id', async () => {
      mockPut.mockResolvedValue({ data: { id: 'e1', title: 'Updated', type: 'event', startDate: '2026-08-20', endDate: '2026-08-20' } });
      await updateEvent('e1', { title: 'Updated' });
      expect(mockPut).toHaveBeenCalledWith('/calendar/events/e1', { title: 'Updated' });
    });
  });

  describe('deleteEvent', () => {
    it('calls DELETE /calendar/events/:id', async () => {
      await deleteEvent('e1');
      expect(mockDelete).toHaveBeenCalledWith('/calendar/events/e1');
    });
  });

  describe('rsvpToEvent', () => {
    it('calls POST /events/:id/rsvp with status', async () => {
      mockPost.mockResolvedValue({ data: { id: 'a1', rsvp_status: 'going' } });
      await rsvpToEvent('e1', 'u1', 'going');
      expect(mockPost).toHaveBeenCalledWith('/events/e1/rsvp', { status: 'going' });
    });
  });

  describe('fetchEventAttendees', () => {
    it('calls the real GET /calendar/events/:id/attendees route (not the dead /events/:id/attendees)', async () => {
      mockGet.mockResolvedValue({ data: { data: [], meta: { page: 1, limit: 100, total: 0, hasMore: false }, statistics: { totalInvited: 0, attending: 0, declined: 0, checkedIn: 0 } } });
      await fetchEventAttendees('e1');
      expect(mockGet).toHaveBeenCalledWith('/calendar/events/e1/attendees', { params: { page: 1, limit: 100 } });
      expect(mockGet).not.toHaveBeenCalledWith('/events/e1/attendees');
    });

    it('maps raw event_attendees rows to the page view shape', async () => {
      mockGet.mockResolvedValue({
        data: { data: [
          { id: 'a1', event_id: 'e1', user_id: 'u1', attendee_type: 'student', response_status: 'going', attended: true, created_at: 't1', profile: { full_name: 'Ada Mensah', email: 'ada@example.test' } },
          { id: 'a2', event_id: 'e1', user_id: null, attendee_type: 'staff', response_status: 'not_going', attended: false, created_at: 't2' },
          { id: 'a3', event_id: 'e1', user_id: 'u3', attendee_type: 'parent', response_status: null, attended: false, created_at: 't3' },
        ], meta: { page: 1, limit: 100, total: 3, hasMore: false }, statistics: { totalInvited: 3, attending: 1, declined: 1, checkedIn: 1 } },
      });
      const result = await fetchEventAttendees('e1');
      expect(result).toEqual([
        { id: 'a1', event_id: 'e1', user_id: 'u1', name: 'Ada Mensah', email: 'ada@example.test', rsvp_status: 'attending', attended: true, created_at: 't1' },
        { id: 'a2', event_id: 'e1', user_id: null, name: null, email: null, rsvp_status: 'declined', attended: false, created_at: 't2' },
        { id: 'a3', event_id: 'e1', user_id: 'u3', name: null, email: null, rsvp_status: 'pending', attended: false, created_at: 't3' },
      ]);
    });

    it('rejects a payload without authoritative page metadata', async () => {
      mockGet.mockResolvedValue({ data: null });
      await expect(fetchEventAttendees('e1')).rejects.toThrow('page contract');
    });

    it('materializes attendee 101 instead of treating page one as complete', async () => {
      const row = (id: string) => ({ id, event_id: 'e1', user_id: id, attendee_type: 'student', response_status: 'going', attended: false, created_at: id });
      mockGet
        .mockResolvedValueOnce({ data: { data: Array.from({ length: 100 }, (_, i) => row(`a${i + 1}`)), meta: { page: 1, limit: 100, total: 101, hasMore: true }, statistics: { totalInvited: 101, attending: 101, declined: 0, checkedIn: 0 } } })
        .mockResolvedValueOnce({ data: { data: [row('a101')], meta: { page: 2, limit: 100, total: 101, hasMore: false }, statistics: { totalInvited: 101, attending: 101, declined: 0, checkedIn: 0 } } });
      const result = await fetchEventAttendees('e1');
      expect(result).toHaveLength(101);
      expect(result[100].id).toBe('a101');
    });
  });

  describe('getEventStatistics', () => {
    it('uses authoritative database stats from the paged attendee contract', async () => {
      mockGet.mockResolvedValue({
        data: { data: [], meta: { page: 1, limit: 1, total: 401, hasMore: true }, statistics: { totalInvited: 401, attending: 220, declined: 31, checkedIn: 119 } },
      });
      const stats = await getEventStatistics('e1');
      expect(mockGet).toHaveBeenCalledWith('/calendar/events/e1/attendees', { params: { page: 1, limit: 1 } });
      expect(mockGet).not.toHaveBeenCalledWith('/events/e1/statistics');
      expect(stats).toEqual({ totalInvited: 401, attending: 220, declined: 31, checkedIn: 119 });
    });

    it('returns zeroed stats for an event with no attendees', async () => {
      mockGet.mockResolvedValue({ data: { data: [], meta: { page: 1, limit: 1, total: 0, hasMore: false }, statistics: { totalInvited: 0, attending: 0, declined: 0, checkedIn: 0 } } });
      const stats = await getEventStatistics('e1');
      expect(stats).toEqual({ totalInvited: 0, attending: 0, declined: 0, checkedIn: 0 });
    });
  });

  describe('fetchUpcomingEvents', () => {
    it('calls GET /calendar/events/upcoming with params', async () => {
      await fetchUpcomingEvents(5);
      expect(mockGet).toHaveBeenCalledWith('/calendar/events/upcoming', {
        params: { limit: 5 },
      });
    });
  });

  describe('fetchEventsByMonth', () => {
    it('calls GET /calendar/events with derived start/end date range', async () => {
      await fetchEventsByMonth(2026, 5);
      expect(mockGet).toHaveBeenCalledWith('/calendar/events', {
        params: { startDate: '2026-05-01', endDate: '2026-05-31' },
      });
    });
  });
});
