/**
 * Extended tests for useTransport hooks
 *
 * Covers the actual React Query hooks: useTransportRoutes, useTransportRoute,
 * useCreateTransportRoute, useUpdateTransportRoute, useDeleteTransportRoute,
 * useCreateRouteStop, useUpdateRouteStop, useDeleteRouteStop,
 * useRouteStudents, useStudentTransport, useAssignStudentTransport,
 * useRemoveStudentTransport, useTransportStats, useVehicles, useVehicle,
 * useVehiclesDueService, useTransportTrips, useTodayTrips, useScheduleTrip,
 * useUpdateTripStatus, useFuelLogs, useCreateFuelLog, useTransportOfficerStats,
 * useRouteAssignments, useRemoveStudentFromRoute, useTransportDrivers
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/transport', () => ({
  fetchTransportRoutes: vi.fn().mockResolvedValue([]),
  fetchTransportRoute: vi.fn().mockResolvedValue({ id: 'r1', route_name: 'Route A' }),
  createTransportRoute: vi.fn().mockResolvedValue({ id: 'r1' }),
  updateTransportRoute: vi.fn().mockResolvedValue({ id: 'r1' }),
  deleteTransportRoute: vi.fn().mockResolvedValue(undefined),
  createRouteStop: vi.fn().mockResolvedValue({ id: 'rs1' }),
  updateRouteStop: vi.fn().mockResolvedValue({ id: 'rs1' }),
  deleteRouteStop: vi.fn().mockResolvedValue(undefined),
  fetchRouteStudents: vi.fn().mockResolvedValue([]),
  fetchStudentTransport: vi.fn().mockResolvedValue({ route_id: 'r1' }),
  assignStudentToRoute: vi.fn().mockResolvedValue({ id: 'st1' }),
  removeStudentFromRoute: vi.fn().mockResolvedValue(undefined),
  fetchTransportStats: vi.fn().mockResolvedValue({ totalRoutes: 5, totalStudents: 100 }),
  fetchVehicles: vi.fn().mockResolvedValue([]),
  fetchVehicle: vi.fn().mockResolvedValue({ id: 'v1' }),
  fetchVehiclesDueService: vi.fn().mockResolvedValue([]),
  fetchTransportTrips: vi.fn().mockResolvedValue([]),
  fetchTodayTrips: vi.fn().mockResolvedValue([]),
  createTransportTrip: vi.fn().mockResolvedValue({ id: 'trip1' }),
  updateTripStatus: vi.fn().mockResolvedValue({ id: 'trip1', status: 'completed' }),
  fetchFuelLogs: vi.fn().mockResolvedValue([]),
  createFuelLog: vi.fn().mockResolvedValue({ id: 'fl1' }),
  fetchTransportOfficerStats: vi.fn().mockResolvedValue({ routes: 5, trips: 10 }),
  fetchTransportDrivers: vi.fn().mockResolvedValue({
    items: [{ id: 'd1', first_name: 'John', last_name: 'Driver', phone: '+254700000000', license_number: 'DL1', license_expiry: '2027-01-01', status: 'active', organization_id: 'org1' }],
    meta: { page: 1, limit: 50, total: 101, hasMore: true },
  }),
  fetchRouteAssignments: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/api/staff', () => ({
  // R59: REAL backend shape — GET /staff includes { users, profiles } as
  // SIBLINGS; the name is on profiles.full_name, NOT users.profiles.full_name.
  fetchStaff: vi.fn().mockResolvedValue([
    { id: 's1', staff_number: 'STF001', employment_status: 'active', designation: 'driver', profiles: { full_name: 'John Driver' } },
  ]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user1', tenant_id: 'tenant1', school_id: 'school1', organization_id: 'org1' },
    user: { id: 'user1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import * as transportApi from '@/lib/api/transport';
import {
  useTransportRoutes,
  useTransportRoute,
  useCreateTransportRoute,
  useUpdateTransportRoute,
  useDeleteTransportRoute,
  useCreateRouteStop,
  useUpdateRouteStop,
  useDeleteRouteStop,
  useRouteStudents,
  useStudentTransport,
  useAssignStudentTransport,
  useRemoveStudentTransport,
  useTransportStats,
  useVehicles,
  useVehicle,
  useVehiclesDueService,
  useTransportTrips,
  useTodayTrips,
  useScheduleTrip,
  useUpdateTripStatus,
  useFuelLogs,
  useCreateFuelLog,
  useTransportOfficerStats,
  useRouteAssignments,
  useRemoveStudentFromRoute,
  useAssignStudentToRoute,
  useTransportDrivers,
} from '@/hooks/useTransport';

describe('useTransport Extended Hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  // ========== Route Queries ==========

  describe('useTransportRoutes', () => {
    it('should fetch routes', async () => {
      const { result } = renderHook(() => useTransportRoutes(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.fetchTransportRoutes).toHaveBeenCalledWith('tenant1');
    });
  });

  describe('useTransportRoute', () => {
    it('should fetch single route', async () => {
      const { result } = renderHook(() => useTransportRoute('r1'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });

    it('should not fetch without routeId', () => {
      const { result } = renderHook(() => useTransportRoute(undefined), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  // ========== Route Mutations ==========

  describe('useCreateTransportRoute', () => {
    it('should create route', async () => {
      const { result } = renderHook(() => useCreateTransportRoute(), { wrapper });
      await act(async () => {
        result.current.mutate({ route_name: 'Route B', vehicle_registration: 'KDA 123A', organization_id: 'org1' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useUpdateTransportRoute', () => {
    it('should update route', async () => {
      const { result } = renderHook(() => useUpdateTransportRoute(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'r1', route_name: 'Updated Route' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useDeleteTransportRoute', () => {
    it('should delete route', async () => {
      const { result } = renderHook(() => useDeleteTransportRoute(), { wrapper });
      await act(async () => {
        result.current.mutate('r1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  // ========== Stop Mutations ==========

  describe('useCreateRouteStop', () => {
    it('should create stop', async () => {
      const { result } = renderHook(() => useCreateRouteStop(), { wrapper });
      await act(async () => {
        result.current.mutate({ route_id: 'r1', stop_name: 'Stop A', stop_order: 1, location_description: 'Near market' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useUpdateRouteStop', () => {
    it('should update stop', async () => {
      const { result } = renderHook(() => useUpdateRouteStop(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'rs1', stop_name: 'Updated Stop' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useDeleteRouteStop', () => {
    it('should delete stop', async () => {
      const { result } = renderHook(() => useDeleteRouteStop(), { wrapper });
      await act(async () => {
        result.current.mutate('rs1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  // ========== Student Transport ==========

  describe('useRouteStudents', () => {
    it('should fetch students for route', async () => {
      const { result } = renderHook(() => useRouteStudents('r1'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });

    it('should not fetch without routeId', () => {
      const { result } = renderHook(() => useRouteStudents(undefined), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentTransport', () => {
    it('should fetch student transport info', async () => {
      const { result } = renderHook(() => useStudentTransport('s1'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useAssignStudentTransport', () => {
    it('should assign student to route', async () => {
      const { result } = renderHook(() => useAssignStudentTransport(), { wrapper });
      await act(async () => {
        result.current.mutate({ student_id: 's1', route_id: 'r1', uses_morning: true, uses_afternoon: true });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useRemoveStudentTransport', () => {
    it('should remove student from route', async () => {
      const { result } = renderHook(() => useRemoveStudentTransport(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'st1' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTransportStats', () => {
    it('should fetch transport stats', async () => {
      const { result } = renderHook(() => useTransportStats(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual({ totalRoutes: 5, totalStudents: 100 });
    });
  });

  // ========== Vehicle Hooks ==========

  describe('useVehicles', () => {
    it('should fetch vehicles', async () => {
      const { result } = renderHook(() => useVehicles(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useVehicle', () => {
    it('should fetch single vehicle', async () => {
      const { result } = renderHook(() => useVehicle('v1'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useVehiclesDueService', () => {
    it('should fetch vehicles due for service', async () => {
      const { result } = renderHook(() => useVehiclesDueService(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  // ========== Trip Hooks ==========

  describe('useTransportTrips', () => {
    it('should fetch trips', async () => {
      const { result } = renderHook(() => useTransportTrips(10), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTodayTrips', () => {
    it('should fetch today trips', async () => {
      const { result } = renderHook(() => useTodayTrips(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useScheduleTrip', () => {
    it('should schedule a trip', async () => {
      const { result } = renderHook(() => useScheduleTrip(), { wrapper });
      await act(async () => {
        result.current.mutate({
          vehicle_id: 'v1', route_id: 'r1', driver_id: 'd1',
          departure_time: '07:00', arrival_time: '08:00',
          status: 'scheduled' as const, purpose: 'morning_pickup',
          trip_date: '2026-04-10',
        });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useUpdateTripStatus', () => {
    it('should update trip status', async () => {
      const { result } = renderHook(() => useUpdateTripStatus(), { wrapper });
      await act(async () => {
        result.current.mutate({ tripId: 'trip1', status: 'completed' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  // ========== Fuel Hooks ==========

  describe('useFuelLogs', () => {
    it('should fetch fuel logs', async () => {
      const { result } = renderHook(() => useFuelLogs(20), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useCreateFuelLog', () => {
    it('should create fuel log', async () => {
      const { result } = renderHook(() => useCreateFuelLog(), { wrapper });
      await act(async () => {
        result.current.mutate({
          vehicle_id: 'v1', date: '2026-04-10', liters: 50, cost: '7500.00',
          odometer_reading: 45000, fuel_type: 'diesel',
        });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  // ========== Stats & Aliases ==========

  describe('useTransportOfficerStats', () => {
    it('should fetch officer stats', async () => {
      const { result } = renderHook(() => useTransportOfficerStats(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useRouteAssignments', () => {
    it('should fetch route assignments', async () => {
      const { result } = renderHook(() => useRouteAssignments('r1'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useRemoveStudentFromRoute (alias)', () => {
    it('should remove student', async () => {
      const { result } = renderHook(() => useRemoveStudentFromRoute(), { wrapper });
      await act(async () => {
        result.current.mutate('st1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useAssignStudentToRoute (alias)', () => {
    it('should be same as useAssignStudentTransport', () => {
      const { result: r1 } = renderHook(() => useAssignStudentToRoute(), { wrapper });
      expect(r1.current.mutate).toBeDefined();
    });
  });

  describe('useTransportDrivers', () => {
    it('fetches the typed paginated transport-driver register', async () => {
      const { result } = renderHook(() => useTransportDrivers(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.items).toHaveLength(1);
      expect(result.current.data?.items[0]).toEqual(expect.objectContaining({
        first_name: 'John',
        phone: '+254700000000',
        license_number: 'DL1',
      }));
      expect(result.current.data?.meta).toEqual(expect.objectContaining({ total: 101, hasMore: true }));
      expect(transportApi.fetchTransportDrivers).toHaveBeenCalledWith(1, 50, undefined);
    });
  });
});
