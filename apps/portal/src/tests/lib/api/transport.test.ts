/**
 * Tests for transport.ts API service layer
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
  fetchTransportRoutes,
  fetchTransportRoute,
  createTransportRoute,
  updateTransportRoute,
  deleteTransportRoute,
  createRouteStop,
  fetchRouteStudents,
  fetchStudentTransport,
  fetchRouteAssignments,
  assignStudentToRoute,
  removeStudentFromRoute,
  fetchTransportStats,
  fetchVehicles,
  fetchVehicle,
  createVehicle,
  updateVehicle,
  fetchVehiclesDueService,
  fetchTransportTrips,
  fetchTodayTrips,
  createTransportTrip,
  updateTripStatus,
  fetchFuelLogs,
  createFuelLog,
  fetchTransportOfficerStats,
  TRANSPORT_TRIPS_AVAILABLE,
  TRANSPORT_FUEL_AVAILABLE,
} from '@/lib/api/transport';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockDelete = vi.mocked(backendApi.delete);
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// The patch body is typed `unknown` by the mock; narrow it before reading intent_id.
function intentIdOf(body: unknown): unknown {
  return typeof body === 'object' && body !== null && 'intent_id' in body ? body.intent_id : undefined;
}

describe('Transport API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // TRANSPORT ROUTES
  // ============================================================================

  describe('fetchTransportRoutes', () => {
    it('fetches all transport routes', async () => {
      const routes = [
        { id: 'r1', route_name: 'Route A - Westlands', is_active: true },
        { id: 'r2', route_name: 'Route B - Eastlands', is_active: true },
      ];
      mockGet.mockResolvedValue({
        data: { data: routes, meta: { hasMore: false, nextCursor: null } },
      });
      const result = await fetchTransportRoutes();
      expect(mockGet).toHaveBeenCalledWith('/transport/routes', {
        params: { limit: 100 },
      });
      expect(result).toHaveLength(2);
      expect(result[0].route_name).toBe('Route A - Westlands');
    });

    it('fails closed when authoritative route pagination metadata is absent', async () => {
      mockGet.mockResolvedValue({ data: [] });

      await expect(fetchTransportRoutes()).rejects.toThrow(
        'Transport route catalogue pagination omitted authoritative metadata',
      );
    });

    it('walks every authoritative route page instead of treating page one as complete', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'r1', route_name: 'First', is_active: true }],
            meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'next' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'r2', route_name: 'Second', is_active: true }],
            meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
          },
        });

      const result = await fetchTransportRoutes();

      expect(result.map((route) => route.id)).toEqual(['r1', 'r2']);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/transport/routes', {
        params: { limit: 100, after: 'next' },
      });
    });
  });

  describe('fetchTransportRoute', () => {
    it('fetches a single route by ID', async () => {
      const route = { id: 'r1', route_name: 'Route A', stops: [] };
      mockGet.mockResolvedValue({ data: route });
      const result = await fetchTransportRoute('r1');
      expect(mockGet).toHaveBeenCalledWith('/transport/routes/r1');
      expect(result.id).toBe('r1');
    });
  });

  describe('createTransportRoute', () => {
    it('creates a new transport route', async () => {
      const input = {
        route_name: 'Route C',
        organization_id: 'org-1',
        driver_name: 'John Doe',
        capacity: 40,
      };
      const created = { id: 'r3', tenant_id: 't1', is_active: true, created_at: '', updated_at: '', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await createTransportRoute(input);
      expect(mockPost).toHaveBeenCalledWith('/transport/routes', input);
      expect(result.route_name).toBe('Route C');
    });

    it('maps legacy vehicle_number/fee_amount onto the DTO fields and drops them', async () => {
      mockPost.mockResolvedValue({ data: { id: 'r4' } });
      await createTransportRoute({
        route_name: 'Route D',
        organization_id: 'org-1',
        vehicle_number: 'KAA 123B',
        fee_amount: 2500,
      } as any);
      expect(mockPost).toHaveBeenCalledWith('/transport/routes', {
        route_name: 'Route D',
        organization_id: 'org-1',
        vehicle_registration: 'KAA 123B',
        // INV-MONEY-002: the legacy numeric key is converted, not forwarded.
        monthly_fee: '2500.00',
      });
    });

    // INV-MONEY-002: CreateRouteDto.monthly_fee is @IsExactMoney — it accepts
    // ONLY a string matching /^(0|[1-9]\d*)(\.\d{1,2})?$/, so a JSON number
    // is a hard 400. The admin's typed text must survive to the request body.
    it('sends monthly_fee as an exact decimal STRING, never a number', async () => {
      mockPost.mockResolvedValue({ data: { id: 'r5' } });
      await createTransportRoute({
        route_name: 'Route E',
        organization_id: 'org-1',
        monthly_fee: '4500.75',
      });
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(typeof body.monthly_fee).toBe('string');
      expect(body.monthly_fee).toBe('4500.75');
      expect(body.monthly_fee).toMatch(/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/);
    });

    it('refuses a monthly_fee that cannot be sent exactly', async () => {
      await expect(
        createTransportRoute({
          route_name: 'Route F',
          organization_id: 'org-1',
          // Three decimals: Decimal(10,2) would silently drop the third.
          monthly_fee: '4500.755',
        })
      ).rejects.toThrow(/monthly_fee/);
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('updateTransportRoute', () => {
    it('updates an existing route', async () => {
      const updated = { id: 'r1', route_name: 'Route A Updated', is_active: false };
      mockPatch.mockResolvedValue({ data: updated });
      const result = await updateTransportRoute('r1', { is_active: false });
      expect(mockPatch).toHaveBeenCalledWith('/transport/routes/r1', { is_active: false });
      expect(result.is_active).toBe(false);
    });

    // UpdateRouteDto.monthly_fee carries the same @IsExactMoney contract.
    it('sends monthly_fee as an exact decimal STRING on PATCH', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'r1' } });
      await updateTransportRoute('r1', { monthly_fee: '600' });
      const body = mockPatch.mock.calls[0][1] as Record<string, unknown>;
      expect(typeof body.monthly_fee).toBe('string');
      expect(body.monthly_fee).toBe('600.00');
    });
  });

  describe('deleteTransportRoute', () => {
    it('deletes a route', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await deleteTransportRoute('r1');
      expect(mockDelete).toHaveBeenCalledWith('/transport/routes/r1');
    });
  });

  // ============================================================================
  // ROUTE STOPS
  // ============================================================================

  describe('createRouteStop', () => {
    // R20-04: the backend exposes ONLY the nested route POST /transport/routes/:routeId/stops
    // (transport-route-stops.controller.ts:38, body = CreateRouteStopDto). There is NO bare
    // POST /transport/stops. routeId is a PATH param; route_id must NOT be sent in the body.
    it('posts to the nested route endpoint with route_id stripped from the body', async () => {
      const input = { route_id: 'r1', stop_name: 'Westlands Bus Stop', stop_order: 1 };
      const created = { id: 's1', created_at: '', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await createRouteStop(input);
      // URL carries routeId as a path segment, NOT the dead bare /transport/stops path.
      expect(mockPost).toHaveBeenCalledWith('/transport/routes/r1/stops', {
        stop_name: 'Westlands Bus Stop',
        stop_order: 1,
      });
      // Guard against regressing to the 404-ing bare path.
      expect(mockPost).not.toHaveBeenCalledWith('/transport/stops', expect.anything());
      // Body must match CreateRouteStopDto field names (stop_name, NOT name) and must not leak route_id.
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(body).not.toHaveProperty('route_id');
      expect(body).not.toHaveProperty('name');
      expect(body).toHaveProperty('stop_name', 'Westlands Bus Stop');
      expect(result.stop_name).toBe('Westlands Bus Stop');
    });

    it('forwards the optional CreateRouteStopDto fields in the body', async () => {
      const input = {
        route_id: 'route-abc',
        stop_name: 'Eastlands Gate',
        stop_order: 3,
        pickup_time: '07:15',
        dropoff_time: '16:45',
      };
      mockPost.mockResolvedValue({ data: { id: 's2', created_at: '', ...input } });
      await createRouteStop(input);
      expect(mockPost).toHaveBeenCalledWith('/transport/routes/route-abc/stops', {
        stop_name: 'Eastlands Gate',
        stop_order: 3,
        pickup_time: '07:15',
        dropoff_time: '16:45',
      });
    });
  });

  // ============================================================================
  // STUDENT TRANSPORT
  // ============================================================================

  describe('fetchRouteStudents', () => {
    it('fetches students assigned to a route via the real flat assignments route', async () => {
      const students = [{ id: 'st1', student_id: 'stu-1', route_id: 'r1' }];
      mockGet.mockResolvedValue({ data: { data: students, meta: { total: 1, page: 1, limit: 100, hasMore: false } } });
      const result = await fetchRouteStudents('r1');
      // R23-01: the nested /transport/routes/:id/students path does not exist.
      expect(mockGet).toHaveBeenCalledWith('/transport/assignments', { params: { routeId: 'r1', page: 1, limit: 100 } });
      expect(result).toHaveLength(1);
    });
  });

  describe('fetchStudentTransport', () => {
    it('fetches a student assignment via the real route and maps transport_routes -> route', async () => {
      const rows = [{ id: 'st1', student_id: 'stu-1', route_id: 'r1', transport_routes: { route_name: 'Route A' } }];
      mockGet.mockResolvedValue({ data: { data: rows, meta: { total: 1, page: 1, limit: 100, hasMore: false } } });
      const result = await fetchStudentTransport('stu-1');
      // R23-01: /transport/students/:id/assignment does not exist.
      expect(mockGet).toHaveBeenCalledWith('/transport/assignments', { params: { studentId: 'stu-1', page: 1, limit: 100 } });
      expect(result?.route?.route_name).toBe('Route A');
    });

    it('returns null when no assignment found', async () => {
      mockGet.mockResolvedValue({ data: { data: [], meta: { total: 1, page: 1, limit: 100, hasMore: false } } });
      const result = await fetchStudentTransport('stu-unknown');
      expect(result).toBeNull();
    });
  });

  describe('fetchRouteAssignments (R23-01)', () => {
    it('uses the real GET /transport/assignments?routeId= route and maps students -> student', async () => {
      const rows = [{ id: 'a1', student_id: 'stu-1', route_id: 'r1', students: { first_name: 'Ada', last_name: 'Lovelace', admission_number: 'ADM-1' } }];
      mockGet.mockResolvedValue({ data: { data: rows, meta: { total: 1, page: 1, limit: 100, hasMore: false } } });
      const result = await fetchRouteAssignments('r1');
      // The dialog reads assignment.student?.first_name and assignment.student_id;
      // the backend returns the join under `students`. The old nested
      // /transport/routes/:routeId/assignments path 404'd (always empty -> 0 count).
      expect(mockGet).toHaveBeenCalledWith('/transport/assignments', { params: { routeId: 'r1', page: 1, limit: 100 } });
      expect(result[0].student_id).toBe('stu-1');
      expect(result[0].student?.first_name).toBe('Ada');
    });

    it('returns an empty array (not a throw) when there are no assignments', async () => {
      mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } } });
      const result = await fetchRouteAssignments('r1');
      expect(result).toEqual([]);
    });
  });

  describe('assignStudentToRoute', () => {
    it('remaps snake_case input to the camelCase AssignStudentDto and drops undeclared keys', async () => {
      const input = { student_id: 'stu-1', route_id: 'r1', start_date: '2026-01-01' };
      const created = { id: 'st1', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await assignStudentToRoute(input);
      // DTO declares only studentId!/routeId!/stopId — start_date is non-whitelisted
      // and must NOT be forwarded (forbidNonWhitelisted would 400).
      expect(mockPost).toHaveBeenCalledWith('/transport/assignments', {
        studentId: 'stu-1',
        routeId: 'r1',
      });
      expect(result.id).toBe('st1');
    });

    it('forwards pickup_stop_id as the DTO stopId field when present', async () => {
      const input = { student_id: 'stu-2', route_id: 'r2', pickup_stop_id: 'stop-9' };
      mockPost.mockResolvedValue({ data: { id: 'st2', ...input } });
      await assignStudentToRoute(input);
      expect(mockPost).toHaveBeenCalledWith('/transport/assignments', {
        studentId: 'stu-2',
        routeId: 'r2',
        stopId: 'stop-9',
      });
    });
  });

  describe('removeStudentFromRoute', () => {
    it('removes a student transport assignment', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await removeStudentFromRoute('st1');
      expect(mockDelete).toHaveBeenCalledWith('/transport/assignments/st1');
    });
  });

  // ============================================================================
  // STATS
  // ============================================================================

  describe('fetchTransportStats', () => {
    it('fetches transport statistics', async () => {
      const stats = {
        totalRoutes: 5,
        totalStops: 30,
        totalCapacity: 200,
        totalPassengers: 180,
        totalStudents: 175,
        utilizationRate: 0.875,
        monthlyRevenue: '50000.00',
        currency: 'NGN',
      };
      mockGet.mockResolvedValue({ data: stats });
      const result = await fetchTransportStats();
      expect(mockGet).toHaveBeenCalledWith('/transport/stats');
      expect(result.totalRoutes).toBe(5);
      expect(result.utilizationRate).toBe(0.875);
      expect(result.monthlyRevenue).toBe('50000.00');
      expect(result.currency).toBe('NGN');
    });
  });

  // ============================================================================
  // VEHICLES
  // ============================================================================

  describe('fetchVehicles', () => {
    // The mock now carries the REAL wire shape. It used to assert against
    // registration_number/type — names the backend never sends (the columns are
    // vehicle_registration/vehicle_type) — so it passed while the fleet card
    // rendered a blank number plate in production.
    it('fetches all vehicles and maps the wire columns onto the portal names', async () => {
      const vehicles = [
        { id: 'v1', vehicle_registration: 'KAA 123A', vehicle_type: 'bus', capacity: 50, status: 'available' },
      ];
      mockGet.mockResolvedValue({ data: vehicles });
      const result = await fetchVehicles();
      expect(mockGet).toHaveBeenCalledWith('/transport/vehicles', { params: { page: '1', limit: '100' } });
      expect(result[0].registration_number).toBe('KAA 123A');
      expect(result[0].type).toBe('bus');
    });
  });

  describe('fetchVehicles paging', () => {
    const page = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `v${i}`, vehicle_registration: `R${i}` }));
    it('reads every page, so a fleet over 100 is not silently truncated', async () => {
      mockGet.mockResolvedValueOnce({ data: page(100) }).mockResolvedValueOnce({ data: page(30) });
      const result = await fetchVehicles();
      expect(result).toHaveLength(130);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/transport/vehicles', { params: { page: '2', limit: '100' } });
    });
  });

  describe('fetchVehicle', () => {
    it('fetches a single vehicle by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 'v1', registration_number: 'KAA 123A' } });
      const result = await fetchVehicle('v1');
      expect(mockGet).toHaveBeenCalledWith('/transport/vehicles/v1');
      expect(result.id).toBe('v1');
    });
  });

  describe('createVehicle', () => {
    // CreateVehicleDto declares vehicle_registration/vehicle_type (+ a required
    // organization_id) and the global ValidationPipe runs forbidNonWhitelisted,
    // so posting the portal's own field names 400'd the whole request.
    it('creates a new vehicle using the DTO field names', async () => {
      const input = {
        registration_number: 'KBB 456B',
        type: 'van' as const,
        capacity: 14,
        status: 'available' as const,
        organization_id: 'org-1',
      };
      mockPost.mockResolvedValue({
        data: { id: 'v2', tenant_id: 't1', vehicle_registration: 'KBB 456B', vehicle_type: 'van', capacity: 14, status: 'available' },
      });
      const result = await createVehicle('tenant-1', input);
      expect(mockPost).toHaveBeenCalledWith('/transport/vehicles', {
        vehicle_registration: 'KBB 456B',
        vehicle_type: 'van',
        capacity: 14,
        status: 'available',
        organization_id: 'org-1',
        intent_id: expect.stringMatching(UUID_V4),
      });
      expect(result.registration_number).toBe('KBB 456B');
    });
  });

  describe('updateVehicle', () => {
    it('updates a vehicle', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'v1', status: 'maintenance' } });
      const result = await updateVehicle('v1', { status: 'maintenance' });
      expect(mockPatch).toHaveBeenCalledWith('/transport/vehicles/v1', {
        status: 'maintenance',
        intent_id: expect.stringMatching(UUID_V4),
      });
      expect(result.status).toBe('maintenance');
    });

    it('sends a fresh intent_id for every user intent', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'v1', status: 'maintenance' } });
      await updateVehicle('v1', { status: 'maintenance' });
      await updateVehicle('v1', { status: 'maintenance' });
      const [first, second] = mockPatch.mock.calls.map(([, body]) => intentIdOf(body));
      expect(first).toMatch(UUID_V4);
      expect(second).toMatch(UUID_V4);
      expect(first).not.toBe(second);
    });
  });

  describe('fetchVehiclesDueService', () => {
    it('fetches vehicles that need service', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'v1', service_due: true }] });
      const result = await fetchVehiclesDueService();
      expect(mockGet).toHaveBeenCalledWith('/transport/vehicles', { params: { serviceDue: 'true', page: '1', limit: '100' } });
      expect(result[0].service_due).toBe(true);
    });
  });

  // ============================================================================
  // TRIPS
  // ============================================================================

  describe('fetchTransportTrips', () => {
    it('fetches trips with default limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchTransportTrips();
      expect(mockGet).toHaveBeenCalledWith('/transport/trips', { params: { limit: '20' } });
    });

    it('fetches trips with custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchTransportTrips(undefined, 5);
      expect(mockGet).toHaveBeenCalledWith('/transport/trips', { params: { limit: '5' } });
    });
  });

  describe('fetchTodayTrips', () => {
    it("fetches today's trips", async () => {
      const trips = [{ id: 'tr1', status: 'in_progress', trip_date: '2026-04-09' }];
      mockGet.mockResolvedValue({ data: trips });
      const result = await fetchTodayTrips();
      expect(mockGet).toHaveBeenCalledWith('/transport/trips/today', { params: { limit: '100', page: '1' } });
      expect(result[0].status).toBe('in_progress');
    });

    it('follows pages until a short page so >100 trips are not truncated', async () => {
      const full = Array.from({ length: 100 }, (_, i) => ({ id: `a${i}` }));
      mockGet.mockResolvedValueOnce({ data: full }).mockResolvedValueOnce({ data: [{ id: 'b0' }] });
      const result = await fetchTodayTrips();
      expect(mockGet).toHaveBeenCalledTimes(2);
      expect(mockGet).toHaveBeenLastCalledWith('/transport/trips/today', { params: { limit: '100', page: '2' } });
      expect(result).toHaveLength(101);
    });
  });

  describe('createTransportTrip', () => {
    it('creates a new trip', async () => {
      const input = {
        intent_id: '7b1f6d1e-5a3c-4c52-9f0e-2d8a4b6c9e10',
        vehicle_id: 'v1',
        trip_date: '2026-04-10',
        status: 'scheduled' as const,
      };
      mockPost.mockResolvedValue({ data: { id: 'tr2', tenant_id: 't1', created_at: '', updated_at: '', ...input } });
      const result = await createTransportTrip('tenant-1', input);
      expect(mockPost).toHaveBeenCalledWith('/transport/trips', input);
      expect(result.id).toBe('tr2');
    });
  });

  describe('updateTripStatus', () => {
    it('updates trip status', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'tr1', status: 'completed' } });
      const result = await updateTripStatus('tr1', 'completed');
      expect(mockPatch).toHaveBeenCalledWith('/transport/trips/tr1', { status: 'completed' });
      expect(result.status).toBe('completed');
    });
  });

  // ============================================================================
  // FUEL LOGS
  // ============================================================================

  describe('fetchFuelLogs', () => {
    it('fetches fuel logs with default limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchFuelLogs();
      expect(mockGet).toHaveBeenCalledWith('/transport/fuel-logs', { params: { limit: '15' } });
    });

    it('fetches fuel logs with custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchFuelLogs(undefined, 5);
      expect(mockGet).toHaveBeenCalledWith('/transport/fuel-logs', { params: { limit: '5' } });
    });
  });

  describe('createFuelLog', () => {
    it('creates a fuel log entry', async () => {
      const input = {
        vehicle_id: 'v1',
        date: '2026-04-09',
        liters: 60,
        cost: '9000.00',
        fuel_type: 'diesel',
      };
      mockPost.mockResolvedValue({ data: { id: 'fl1', tenant_id: 't1', created_at: '', ...input } });
      const result = await createFuelLog('tenant-1', input);
      expect(mockPost).toHaveBeenCalledWith('/transport/fuel-logs', input);
      expect(result.liters).toBe(60);
    });
  });

  // ============================================================================
  // OFFICER STATS
  // ============================================================================

  describe('fetchTransportOfficerStats', () => {
    it('fetches officer dashboard stats', async () => {
      const stats = { totalVehicles: 8, activeRoutes: 5, todayTrips: 10, needsService: 2 };
      mockGet.mockResolvedValue({ data: stats });
      const result = await fetchTransportOfficerStats();
      expect(mockGet).toHaveBeenCalledWith('/transport/officer-stats');
      expect(result.needsService).toBe(2);
    });
  });

  // ============================================================================
  // INV-TRUTH-001: implemented reads must not turn an outage into empty/zero data
  // ============================================================================

  describe('implemented transport read failures', () => {
    it('exposes write-availability flags as true now that the backend ships', () => {
      expect(TRANSPORT_TRIPS_AVAILABLE).toBe(true);
      expect(TRANSPORT_FUEL_AVAILABLE).toBe(true);
    });

    it('fetchTransportTrips propagates a failed read', async () => {
      mockGet.mockRejectedValue(new Error('Request failed with status code 404'));
      await expect(fetchTransportTrips()).rejects.toThrow('404');
    });

    it('fetchTodayTrips propagates a failed read', async () => {
      mockGet.mockRejectedValue(new Error('Request failed with status code 404'));
      await expect(fetchTodayTrips()).rejects.toThrow('404');
    });

    it('fetchFuelLogs propagates a failed read', async () => {
      mockGet.mockRejectedValue(new Error('Request failed with status code 404'));
      await expect(fetchFuelLogs()).rejects.toThrow('404');
    });

    it('fetchTransportOfficerStats propagates a failed read', async () => {
      mockGet.mockRejectedValue(new Error('Request failed with status code 404'));
      await expect(fetchTransportOfficerStats()).rejects.toThrow('404');
    });
  });

  // ============================================================================
  // Error propagation
  // ============================================================================

  describe('error propagation', () => {
    it('propagates API errors', async () => {
      mockGet.mockRejectedValue(new Error('Server error'));
      await expect(fetchTransportRoutes()).rejects.toThrow('Server error');
    });
  });
});
