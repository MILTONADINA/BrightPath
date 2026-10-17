/**
 * Tests for transport_timetable.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  createTransportRoute,
  fetchTransportRoutes,
  addRouteStops,
  assignStudentToRoute,
  fetchRouteAssignments,
  createTimetable,
  addTimetableEntries,
  fetchClassTimetable,
} from '@/lib/api/transport_timetable';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);

describe('Transport & Timetable API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // TRANSPORT ROUTES
  // ============================================================================

  describe('fetchTransportRoutes', () => {
    it('fetches all routes without organization filter', async () => {
      const routes = [{ id: 'r1', route_name: 'Route North', is_active: true }];
      mockGet.mockResolvedValue({
        data: { data: routes, meta: { hasMore: false, nextCursor: null } },
      });
      const result = await fetchTransportRoutes();
      expect(mockGet).toHaveBeenCalledWith('/transport/routes', {
        params: { limit: 100 },
      });
      expect(result[0].route_name).toBe('Route North');
    });

    it('fetches routes filtered by organization ID', async () => {
      mockGet.mockResolvedValue({
        data: { data: [], meta: { hasMore: false, nextCursor: null } },
      });
      await fetchTransportRoutes('org-1');
      expect(mockGet).toHaveBeenCalledWith('/transport/routes', {
        params: { organizationId: 'org-1', limit: 100 },
      });
    });
  });

  describe('createTransportRoute', () => {
    it('creates a new transport route', async () => {
      const input = {
        organization_id: 'org-1',
        route_name: 'Route South',
        is_active: true,
        created_at: '',
        updated_at: '',
      };
      const created = { id: 'r1', tenant_id: 't1', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await createTransportRoute(input);
      expect(mockPost).toHaveBeenCalledWith('/transport/routes', input);
      expect(result.route_name).toBe('Route South');
    });
  });

  // ============================================================================
  // ROUTE STOPS
  // ============================================================================

  describe('addRouteStops', () => {
    it('adds multiple stops to a route', async () => {
      const stops = [
        { stop_name: 'Stop A', stop_order: 1 },
        { stop_name: 'Stop B', stop_order: 2 },
      ];
      const created = stops.map((s, i) => ({ id: `s${i + 1}`, route_id: 'r1', created_at: '', ...s }));
      mockPost.mockResolvedValue({ data: created });
      const result = await addRouteStops('r1', stops);
      expect(mockPost).toHaveBeenCalledWith('/transport/routes/r1/stops', stops);
      expect(result).toHaveLength(2);
      expect(result[0].stop_name).toBe('Stop A');
    });

    it('adds a single stop', async () => {
      const stops = [{ stop_name: 'Terminal', stop_order: 5 }];
      mockPost.mockResolvedValue({ data: [{ id: 's5', route_id: 'r1', created_at: '', ...stops[0] }] });
      const result = await addRouteStops('r1', stops);
      expect(result).toHaveLength(1);
    });
  });

  // ============================================================================
  // STUDENT TRANSPORT ASSIGNMENT
  // ============================================================================

  describe('assignStudentToRoute', () => {
    it('assigns a student to a route', async () => {
      const input = {
        student_id: 'stu-1',
        route_id: 'r1',
        academic_year_id: 'ay-1',
        start_date: '2026-01-01',
        is_active: true,
      };
      const created = { id: 'ta1', tenant_id: 't1', created_at: '', updated_at: '', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await assignStudentToRoute(input);
      expect(mockPost).toHaveBeenCalledWith('/transport/assignments', input);
      expect(result.student_id).toBe('stu-1');
    });
  });

  describe('fetchRouteAssignments', () => {
    it('fetches assignments for a route', async () => {
      const assignments = [{ id: 'ta1', student_id: 'stu-1', route_id: 'r1' }];
      mockGet.mockResolvedValue({ data: { data: assignments, meta: { total: 1, page: 1, limit: 100, hasMore: false } } });
      const result = await fetchRouteAssignments('r1');
      // Real route: GET /transport/assignments?routeId=:id (query-filtered, numbered pages).
      expect(mockGet).toHaveBeenCalledWith('/transport/assignments', { params: { routeId: 'r1', page: 1, limit: 100 } });
      expect(result[0].student_id).toBe('stu-1');
    });

    it('reads every page, not just the first', async () => {
      const row = (id: string) => ({ id, student_id: id, route_id: 'r1' });
      mockGet
        .mockResolvedValueOnce({ data: { data: [row('a')], meta: { total: 2, page: 1, limit: 100, hasMore: true } } })
        .mockResolvedValueOnce({ data: { data: [row('b')], meta: { total: 2, page: 2, limit: 100, hasMore: false } } });
      const result = await fetchRouteAssignments('r1');
      expect(mockGet).toHaveBeenCalledWith('/transport/assignments', { params: { routeId: 'r1', page: 2, limit: 100 } });
      expect(result.map((r) => r.id)).toEqual(['a', 'b']);
    });
  });

  // ============================================================================
  // TIMETABLE
  // ============================================================================

  describe('createTimetable', () => {
    it('creates a new weekly timetable', async () => {
      const input = {
        organization_id: 'org-1',
        academic_year_id: 'ay-1',
        name: 'Term 1 Timetable',
        type: 'weekly' as const,
        effective_from: '2026-01-15',
        is_active: true,
      };
      const created = { id: 'tm1', tenant_id: 't1', created_at: '', updated_at: '', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await createTimetable(input);
      expect(mockPost).toHaveBeenCalledWith('/timetables', input);
      expect(result.name).toBe('Term 1 Timetable');
      expect(result.type).toBe('weekly');
    });

    it('creates an exam timetable', async () => {
      const input = {
        organization_id: 'org-1',
        academic_year_id: 'ay-1',
        name: 'Final Exam Timetable',
        type: 'exam' as const,
        effective_from: '2026-05-01',
        is_active: true,
      };
      const created = { id: 'tm2', tenant_id: 't1', created_at: '', updated_at: '', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await createTimetable(input);
      expect(result.type).toBe('exam');
    });
  });

  describe('addTimetableEntries', () => {
    it('adds entries to a timetable', async () => {
      const entries = [
        {
          class_id: 'cls1',
          subject_id: 'sub1',
          day_of_week: 'monday' as const,
          period_number: 1,
          start_time: '08:00',
          end_time: '08:45',
        },
        {
          class_id: 'cls1',
          subject_id: 'sub2',
          day_of_week: 'monday' as const,
          period_number: 2,
          start_time: '08:50',
          end_time: '09:35',
        },
      ];
      const created = entries.map((e, i) => ({
        id: `te${i + 1}`,
        tenant_id: 't1',
        timetable_id: 'tm1',
        created_at: '',
        updated_at: '',
        ...e,
      }));
      mockPost.mockResolvedValue({ data: created });
      const result = await addTimetableEntries('tm1', entries);
      expect(mockPost).toHaveBeenCalledWith(
        '/timetables/entries/bulk',
        entries.map((e) => ({ ...e, timetable_id: 'tm1' }))
      );
      expect(result).toHaveLength(2);
      expect(result[0].day_of_week).toBe('monday');
    });
  });

  // ============================================================================
  // CLASS TIMETABLE
  // ============================================================================

  describe('fetchClassTimetable', () => {
    it('fetches timetable for a specific class', async () => {
      const timetable = [
        { id: 'te1', class_id: 'cls1', subject_id: 'sub1', day_of_week: 'tuesday' },
      ];
      mockGet.mockResolvedValue({ data: timetable });
      const result = await fetchClassTimetable('cls1');
      // Real route: @Controller('timetables') + @Get('class/:classSectionId/schedule').
      expect(mockGet).toHaveBeenCalledWith('/timetables/class/cls1/schedule');
      expect(result[0].day_of_week).toBe('tuesday');
    });

    it('returns empty array when class has no timetable', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const result = await fetchClassTimetable('cls-new');
      expect(result).toEqual([]);
    });
  });

  // ============================================================================
  // Error propagation
  // ============================================================================

  describe('error propagation', () => {
    it('propagates GET errors', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      await expect(fetchClassTimetable('invalid')).rejects.toThrow('Not found');
    });

    it('propagates POST errors', async () => {
      mockPost.mockRejectedValue(new Error('Conflict'));
      await expect(createTimetable({
        organization_id: 'org-1',
        academic_year_id: 'ay-1',
        name: 'Test',
        type: 'weekly',
        effective_from: '2026-01-01',
        is_active: true,
      })).rejects.toThrow('Conflict');
    });
  });
});
