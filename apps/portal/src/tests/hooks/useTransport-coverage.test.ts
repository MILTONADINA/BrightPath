/**
 * Extended coverage tests for useTransport hooks
 *
 * Tests each exported hook by mocking the transport API and rendering
 * hooks with React Query wrapper. Covers query hooks and mutation hooks.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock all dependencies
vi.mock('@/lib/api/transport', () => ({
  fetchTransportRoutes: vi.fn(),
  fetchTransportRoute: vi.fn(),
  createTransportRoute: vi.fn(),
  updateTransportRoute: vi.fn(),
  deleteTransportRoute: vi.fn(),
  createRouteStop: vi.fn(),
  updateRouteStop: vi.fn(),
  deleteRouteStop: vi.fn(),
  fetchRouteStudents: vi.fn(),
  fetchStudentTransport: vi.fn(),
  assignStudentToRoute: vi.fn(),
  removeStudentFromRoute: vi.fn(),
  fetchTransportStats: vi.fn(),
  fetchVehicles: vi.fn(),
  fetchVehicle: vi.fn(),
  fetchVehiclesDueService: vi.fn(),
  fetchTransportTrips: vi.fn(),
  fetchTodayTrips: vi.fn(),
  createTransportTrip: vi.fn(),
  updateTripStatus: vi.fn(),
  fetchFuelLogs: vi.fn(),
  createFuelLog: vi.fn(),
  fetchTransportOfficerStats: vi.fn(),
  fetchRouteAssignments: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user1' },
    profile: { id: 'profile1', tenant_id: 'tenant1', organization_id: 'org1' },
    roles: [{ role: 'transport_officer' }],
    isLoading: false,
    hasRole: vi.fn((r: string) => r === 'transport_officer'),
    hasAnyRole: vi.fn(),
    hasPermission: vi.fn(),
    getRoleHierarchy: vi.fn(() => 3),
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
    session: null,
  }),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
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
  useAssignStudentToRoute,
  useRemoveStudentFromRoute,
  useTransportVehicles,
  useCreateRoute,
} from '@/hooks/useTransport';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useTransport Hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // Query Hooks
  // ============================================================================

  describe('useTransportRoutes', () => {
    it('should fetch routes for tenant', async () => {
      vi.mocked(transportApi.fetchTransportRoutes).mockResolvedValue([{ id: 'r1', route_name: 'Route A' }] as any);
      const { result } = renderHook(() => useTransportRoutes(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual([{ id: 'r1', route_name: 'Route A' }]);
      expect(transportApi.fetchTransportRoutes).toHaveBeenCalledWith('tenant1');
    });
  });

  describe('useTransportRoute', () => {
    it('should fetch single route', async () => {
      vi.mocked(transportApi.fetchTransportRoute).mockResolvedValue({ id: 'r1' } as any);
      const { result } = renderHook(() => useTransportRoute('r1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.fetchTransportRoute).toHaveBeenCalledWith('r1');
    });

    it('should not fetch when routeId missing', () => {
      const { result } = renderHook(() => useTransportRoute(undefined), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useRouteStudents', () => {
    it('should fetch route students', async () => {
      vi.mocked(transportApi.fetchRouteStudents).mockResolvedValue([]);
      const { result } = renderHook(() => useRouteStudents('r1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.fetchRouteStudents).toHaveBeenCalledWith('r1');
    });

    it('should not fetch without routeId', () => {
      const { result } = renderHook(() => useRouteStudents(undefined), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentTransport', () => {
    it('should fetch student transport', async () => {
      vi.mocked(transportApi.fetchStudentTransport).mockResolvedValue({} as any);
      const { result } = renderHook(() => useStudentTransport('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.fetchStudentTransport).toHaveBeenCalledWith('s1');
    });
  });

  describe('useTransportStats', () => {
    it('should fetch stats', async () => {
      vi.mocked(transportApi.fetchTransportStats).mockResolvedValue({ totalRoutes: 5 } as any);
      const { result } = renderHook(() => useTransportStats(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.fetchTransportStats).toHaveBeenCalledWith('tenant1');
    });
  });

  describe('useVehicles', () => {
    it('should fetch vehicles', async () => {
      vi.mocked(transportApi.fetchVehicles).mockResolvedValue([]);
      const { result } = renderHook(() => useVehicles(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.fetchVehicles).toHaveBeenCalledWith('tenant1');
    });
  });

  describe('useVehicle', () => {
    it('should fetch single vehicle', async () => {
      vi.mocked(transportApi.fetchVehicle).mockResolvedValue({ id: 'v1' } as any);
      const { result } = renderHook(() => useVehicle('v1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });

    it('should not fetch without vehicleId', () => {
      const { result } = renderHook(() => useVehicle(undefined), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useVehiclesDueService', () => {
    it('should fetch vehicles due service', async () => {
      vi.mocked(transportApi.fetchVehiclesDueService).mockResolvedValue([]);
      const { result } = renderHook(() => useVehiclesDueService(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTransportTrips', () => {
    it('should fetch trips', async () => {
      vi.mocked(transportApi.fetchTransportTrips).mockResolvedValue([]);
      const { result } = renderHook(() => useTransportTrips(10), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.fetchTransportTrips).toHaveBeenCalledWith('tenant1', 10);
    });
  });

  describe('useTodayTrips', () => {
    it('should fetch today trips', async () => {
      vi.mocked(transportApi.fetchTodayTrips).mockResolvedValue([]);
      const { result } = renderHook(() => useTodayTrips(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useFuelLogs', () => {
    it('should fetch fuel logs', async () => {
      vi.mocked(transportApi.fetchFuelLogs).mockResolvedValue([]);
      const { result } = renderHook(() => useFuelLogs(20), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.fetchFuelLogs).toHaveBeenCalledWith('tenant1', 20);
    });
  });

  describe('useTransportOfficerStats', () => {
    it('should fetch officer stats', async () => {
      vi.mocked(transportApi.fetchTransportOfficerStats).mockResolvedValue({ totalRoutes: 5 } as any);
      const { result } = renderHook(() => useTransportOfficerStats(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useRouteAssignments', () => {
    it('should fetch route assignments', async () => {
      vi.mocked(transportApi.fetchRouteAssignments).mockResolvedValue([]);
      const { result } = renderHook(() => useRouteAssignments('r1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  // ============================================================================
  // Mutation Hooks
  // ============================================================================

  describe('useCreateTransportRoute', () => {
    it('should create route on mutate', async () => {
      vi.mocked(transportApi.createTransportRoute).mockResolvedValue({ id: 'r1' } as any);
      const { result } = renderHook(() => useCreateTransportRoute(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate({ route_name: 'New Route' } as any);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.createTransportRoute).toHaveBeenCalledWith(
        expect.objectContaining({ route_name: 'New Route' }),
        'tenant1'
      );
    });
  });

  describe('useUpdateTransportRoute', () => {
    it('should update route on mutate', async () => {
      vi.mocked(transportApi.updateTransportRoute).mockResolvedValue({ id: 'r1' } as any);
      const { result } = renderHook(() => useUpdateTransportRoute(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate({ id: 'r1', route_name: 'Updated' } as any);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.updateTransportRoute).toHaveBeenCalledWith('r1', expect.objectContaining({ route_name: 'Updated' }));
    });
  });

  describe('useDeleteTransportRoute', () => {
    it('should delete route on mutate', async () => {
      vi.mocked(transportApi.deleteTransportRoute).mockResolvedValue(undefined as any);
      const { result } = renderHook(() => useDeleteTransportRoute(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate('r1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.deleteTransportRoute).toHaveBeenCalledWith('r1');
    });
  });

  describe('useCreateRouteStop', () => {
    it('should create stop on mutate', async () => {
      vi.mocked(transportApi.createRouteStop).mockResolvedValue({ id: 'rs1' } as any);
      const { result } = renderHook(() => useCreateRouteStop(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate({ stop_name: 'Stop A', route_id: 'r1', stop_order: 1 } as any);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useUpdateRouteStop', () => {
    it('should update stop on mutate', async () => {
      vi.mocked(transportApi.updateRouteStop).mockResolvedValue({ id: 'rs1' } as any);
      const { result } = renderHook(() => useUpdateRouteStop(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate({ id: 'rs1', stop_name: 'Updated Stop' } as any);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useDeleteRouteStop', () => {
    it('should delete stop on mutate', async () => {
      vi.mocked(transportApi.deleteRouteStop).mockResolvedValue(undefined as any);
      const { result } = renderHook(() => useDeleteRouteStop(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate('rs1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useAssignStudentTransport', () => {
    it('should assign student on mutate', async () => {
      vi.mocked(transportApi.assignStudentToRoute).mockResolvedValue({ id: 'st1' } as any);
      const { result } = renderHook(() => useAssignStudentTransport(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate({
          student_id: 's1',
          route_id: 'r1',
          uses_morning: true,
          uses_afternoon: true,
        });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.assignStudentToRoute).toHaveBeenCalledWith(
        expect.objectContaining({ student_id: 's1', route_id: 'r1' }),
        'tenant1'
      );
    });
  });

  describe('useRemoveStudentTransport', () => {
    it('should remove student on mutate', async () => {
      vi.mocked(transportApi.removeStudentFromRoute).mockResolvedValue(undefined as any);
      const { result } = renderHook(() => useRemoveStudentTransport(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate({ id: 'st1' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.removeStudentFromRoute).toHaveBeenCalledWith('st1');
    });
  });

  describe('useScheduleTrip', () => {
    it('should schedule trip on mutate', async () => {
      vi.mocked(transportApi.createTransportTrip).mockResolvedValue({ id: 'trip1' } as any);
      const { result } = renderHook(() => useScheduleTrip(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate({
          vehicle_id: 'v1',
          route_id: 'r1',
          driver_id: 'd1',
          trip_date: '2026-04-07',
          departure_time: '06:30',
          purpose: 'morning_pickup',
          status: 'scheduled',
        } as any);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.createTransportTrip).toHaveBeenCalledWith('tenant1', expect.objectContaining({
        purpose: 'morning_pickup',
        intent_id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/),
      }));
    });
  });

  describe('useUpdateTripStatus', () => {
    it('should update trip status on mutate', async () => {
      vi.mocked(transportApi.updateTripStatus).mockResolvedValue({ id: 'trip1' } as any);
      const { result } = renderHook(() => useUpdateTripStatus(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate({ tripId: 'trip1', status: 'in_progress' as any });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.updateTripStatus).toHaveBeenCalledWith('trip1', 'in_progress');
    });
  });

  describe('useCreateFuelLog', () => {
    it('should create fuel log on mutate', async () => {
      vi.mocked(transportApi.createFuelLog).mockResolvedValue({ id: 'fl1' } as any);
      const { result } = renderHook(() => useCreateFuelLog(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate({
          vehicle_id: 'v1',
          liters: 50,
          cost: 7500,
          odometer: 45000,
          fuel_date: '2026-04-07',
        } as any);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.createFuelLog).toHaveBeenCalledWith('tenant1', expect.objectContaining({ liters: 50 }));
    });
  });

  describe('useRemoveStudentFromRoute', () => {
    it('should remove student from route on mutate', async () => {
      vi.mocked(transportApi.removeStudentFromRoute).mockResolvedValue(undefined as any);
      const { result } = renderHook(() => useRemoveStudentFromRoute(), { wrapper: createWrapper() });
      await act(async () => {
        result.current.mutate('assignment1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.removeStudentFromRoute).toHaveBeenCalledWith('assignment1');
    });
  });

  // ============================================================================
  // Aliases
  // ============================================================================

  describe('aliases', () => {
    it('useAssignStudentToRoute is same as useAssignStudentTransport', () => {
      // These return the same hook reference
      const { result: r1 } = renderHook(() => useAssignStudentToRoute(), { wrapper: createWrapper() });
      expect(r1.current.mutate).toBeDefined();
    });

    it('useTransportVehicles is same as useVehicles', () => {
      vi.mocked(transportApi.fetchVehicles).mockResolvedValue([]);
      const { result } = renderHook(() => useTransportVehicles(), { wrapper: createWrapper() });
      expect(result.current.data).toBeUndefined(); // not yet resolved
    });

    it('useCreateRoute is same as useCreateTransportRoute', () => {
      const { result } = renderHook(() => useCreateRoute(), { wrapper: createWrapper() });
      expect(result.current.mutate).toBeDefined();
    });
  });
});
