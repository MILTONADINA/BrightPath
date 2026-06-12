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
    it('calls POST /calendar/events with input', async () => {
      const input = {
        organization_id: 'org1',
        title: 'Annual Day',
        event_type: 'cultural' as const,
        start_date: '2026-05-01',
        end_date: '2026-05-01',
      };
      await createEvent(input);
      expect(mockPost).toHaveBeenCalledWith('/calendar/events', input);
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
    it('calls GET /events/:id/attendees', async () => {
      await fetchEventAttendees('e1');
      expect(mockGet).toHaveBeenCalledWith('/events/e1/attendees');
    });
  });

  describe('getEventStatistics', () => {
    it('calls GET /events/:id/statistics', async () => {
      mockGet.mockResolvedValue({ data: { totalRsvps: 10, going: 7, notGoing: 1, maybe: 2, attended: 5 } });
      const stats = await getEventStatistics('e1');
      expect(mockGet).toHaveBeenCalledWith('/events/e1/statistics');
      expect(stats.totalRsvps).toBe(10);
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
    it('calls GET /events/calendar with year and month', async () => {
      await fetchEventsByMonth(2026, 5, 'org1');
      expect(mockGet).toHaveBeenCalledWith('/events/calendar', {
        params: { year: 2026, month: 5, organizationId: 'org1' },
      });
    });
  });
});
