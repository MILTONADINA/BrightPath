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
    mockPost.mockResolvedValue({ data: { id: 'e1' } });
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
      mockGet.mockResolvedValue({ data: [{ id: 'e1', title: 'Sports Day' }] });
      const result = await fetchEvents();
      expect(result).toEqual([{ id: 'e1', title: 'Sports Day' }]);
    });
  });

  describe('fetchEventById', () => {
    it('calls GET /calendar/events/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'e1' } });
      const result = await fetchEventById('e1');
      expect(mockGet).toHaveBeenCalledWith('/calendar/events/e1');
      expect(result).toEqual({ id: 'e1' });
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
      mockPost.mockResolvedValue({ data: { id: 'e2', title: 'Annual Day' } });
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
      mockPut.mockResolvedValue({ data: { id: 'e1', title: 'Updated' } });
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
      await fetchEventAttendees('e1');
      expect(mockGet).toHaveBeenCalledWith('/calendar/events/e1/attendees');
      expect(mockGet).not.toHaveBeenCalledWith('/events/e1/attendees');
    });

    it('maps raw event_attendees rows to the page view shape', async () => {
      mockGet.mockResolvedValue({
        data: [
          { id: 'a1', event_id: 'e1', user_id: 'u1', attendee_type: 'student', response_status: 'going', attended: true, created_at: 't1' },
          { id: 'a2', event_id: 'e1', user_id: null, attendee_type: 'staff', response_status: 'not_going', attended: false, created_at: 't2' },
          { id: 'a3', event_id: 'e1', user_id: 'u3', attendee_type: 'parent', response_status: null, attended: false, created_at: 't3' },
        ],
      });
      const result = await fetchEventAttendees('e1');
      expect(result).toEqual([
        { id: 'a1', event_id: 'e1', user_id: 'u1', name: 'u1', email: '', rsvp_status: 'attending', attended: true, created_at: 't1' },
        { id: 'a2', event_id: 'e1', user_id: null, name: 'staff', email: '', rsvp_status: 'declined', attended: false, created_at: 't2' },
        { id: 'a3', event_id: 'e1', user_id: 'u3', name: 'u3', email: '', rsvp_status: 'pending', attended: false, created_at: 't3' },
      ]);
    });

    it('tolerates a null/empty payload', async () => {
      mockGet.mockResolvedValue({ data: null });
      await expect(fetchEventAttendees('e1')).resolves.toEqual([]);
    });
  });

  describe('getEventStatistics', () => {
    it('derives stats from /calendar/events/:id/attendees (no dead /events/:id/statistics call)', async () => {
      mockGet.mockResolvedValue({
        data: [
          { id: 'a1', event_id: 'e1', user_id: 'u1', attendee_type: 'student', response_status: 'going', attended: true, created_at: 't1' },
          { id: 'a2', event_id: 'e1', user_id: 'u2', attendee_type: 'student', response_status: 'going', attended: false, created_at: 't2' },
          { id: 'a3', event_id: 'e1', user_id: 'u3', attendee_type: 'staff', response_status: 'not_going', attended: false, created_at: 't3' },
          { id: 'a4', event_id: 'e1', user_id: 'u4', attendee_type: 'parent', response_status: 'maybe', attended: true, created_at: 't4' },
        ],
      });
      const stats = await getEventStatistics('e1');
      expect(mockGet).toHaveBeenCalledWith('/calendar/events/e1/attendees');
      expect(mockGet).not.toHaveBeenCalledWith('/events/e1/statistics');
      expect(stats).toEqual({ totalInvited: 4, attending: 2, declined: 1, checkedIn: 2 });
    });

    it('returns zeroed stats for an event with no attendees', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const stats = await getEventStatistics('e1');
      expect(stats).toEqual({ totalInvited: 0, attending: 0, declined: 0, checkedIn: 0 });
    });
  });

  describe('fetchUpcomingEvents', () => {
    it('calls GET /calendar/events/upcoming with params', async () => {
      await fetchUpcomingEvents('org1', 5);
      expect(mockGet).toHaveBeenCalledWith('/calendar/events/upcoming', {
        params: { organizationId: 'org1', limit: 5 },
      });
    });
  });

  describe('fetchEventsByMonth', () => {
    it('calls GET /calendar/events with derived start/end date range', async () => {
      await fetchEventsByMonth(2026, 5, 'org1');
      expect(mockGet).toHaveBeenCalledWith('/calendar/events', {
        params: { startDate: '2026-05-01', endDate: '2026-05-31', organizationId: 'org1' },
      });
    });
  });
});
