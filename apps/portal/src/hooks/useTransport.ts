/**
 * Transport Module Hooks
 *
 * Provides CRUD operations for transport routes, stops, and student assignments.
 * Part of Phase 3.3 Transport Module.
 * 
 * Uses correct database schema:
 * - transport_routes: route_name, vehicle_registration, organization_id
 * - route_stops: stop_name, stop_order, location_description
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as transportApi from "@/lib/api/transport";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { 
  TransportRoute, 
  RouteStop, 
  StudentTransport,
  CreateRouteInput,
  CreateStopInput 
} from "@/lib/api/transport";

// ============================================
// Transport Route Hooks
// ============================================

export function useTransportRoutes() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["transport-routes", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return transportApi.fetchTransportRoutes(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000, // 5 minutes - routes don't change frequently
  });
}

export function useTransportRoute(routeId?: string) {
  return useQuery({
    queryKey: ["transport-route", routeId],
    queryFn: async () => {
      if (!routeId) throw new Error("Route ID required");
      return transportApi.fetchTransportRoute(routeId);
    },
    enabled: !!routeId,
  });
}

export function useCreateTransportRoute() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: transportApi.CreateRouteInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "transport_routes");

      const result = await transportApi.createTransportRoute(input, profile.tenant_id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "transport_route.created",
        entityType: "transport_route",
        entityId: result?.id,
        details: { routeName: input.route_name },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      toast.success("Route created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create route: ${error.message}`);
    },
  });
}

export function useUpdateTransportRoute() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<transportApi.TransportRoute> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "transport_routes", id);

      const result = await transportApi.updateTransportRoute(id, updates);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "transport_route.updated",
        entityType: "transport_route",
        entityId: id,
        details: { updates },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      queryClient.invalidateQueries({ queryKey: ["transport-route"] });
      toast.success("Route updated successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update route: ${error.message}`);
    },
  });
}

export function useDeleteTransportRoute() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (routeId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "transport_routes", routeId);

      const result = await transportApi.deleteTransportRoute(routeId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "transport_route.deleted",
        entityType: "transport_route",
        entityId: routeId,
        details: { deleted: true },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      toast.success("Route deleted successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete route: ${error.message}`);
    },
  });
}

// ============================================
// Route Stop Hooks
// ============================================

export function useCreateRouteStop() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: transportApi.CreateStopInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "route_stops");

      const result = await transportApi.createRouteStop(input, profile.tenant_id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "route_stop.created",
        entityType: "route_stop",
        entityId: result?.id,
        details: { stopName: input.stop_name, routeId: input.route_id },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      queryClient.invalidateQueries({ queryKey: ["transport-route"] });
      toast.success("Stop added successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to add stop: ${error.message}`);
    },
  });
}

export function useUpdateRouteStop() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<transportApi.RouteStop> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "route_stops", id);

      const result = await transportApi.updateRouteStop(id, updates);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "route_stop.updated",
        entityType: "route_stop",
        entityId: id,
        details: { updates },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      queryClient.invalidateQueries({ queryKey: ["transport-route"] });
      toast.success("Stop updated successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update stop: ${error.message}`);
    },
  });
}

export function useDeleteRouteStop() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (stopId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "route_stops", stopId);

      const result = await transportApi.deleteRouteStop(stopId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "route_stop.deleted",
        entityType: "route_stop",
        entityId: stopId,
        details: { deleted: true },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      queryClient.invalidateQueries({ queryKey: ["transport-route"] });
      toast.success("Stop deleted successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete stop: ${error.message}`);
    },
  });
}

// ============================================
// Student Transport Assignment Hooks
// ============================================

export function useRouteStudents(routeId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["route-students", routeId],
    queryFn: async () => {
      if (!routeId) throw new Error("Route ID required");
      return transportApi.fetchRouteStudents(routeId);
    },
    enabled: !!routeId && !!profile?.tenant_id,
  });
}

export function useStudentTransport(studentId?: string) {
  return useQuery({
    queryKey: ["student-transport", studentId],
    queryFn: async () => {
      if (!studentId) throw new Error("Student ID required");
      return transportApi.fetchStudentTransport(studentId);
    },
    enabled: !!studentId,
  });
}

export function useAssignStudentTransport() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      student_id: string;
      route_id: string;
      pickup_stop_id?: string;
      dropoff_stop_id?: string;
      uses_morning?: boolean;
      uses_afternoon?: boolean;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "student_transport");

      const result = await transportApi.assignStudentToRoute(input, profile.tenant_id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "student.transport_assigned",
        entityType: "student_transport",
        entityId: result?.id,
        details: { studentId: input.student_id, routeId: input.route_id },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["route-students"] });
      queryClient.invalidateQueries({ queryKey: ["student-transport"] });
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      toast.success("Student assigned to route");
    },
    onError: (error: Error) => {
      toast.error(`Failed to assign student: ${error.message}`);
    },
  });
}

export function useRemoveStudentTransport() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id }: { id: string; route_id?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "student_transport", id);

      const result = await transportApi.removeStudentFromRoute(id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "student.transport_removed",
        entityType: "student_transport",
        entityId: id,
        details: { removed: true },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["route-students"] });
      queryClient.invalidateQueries({ queryKey: ["student-transport"] });
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      toast.success("Student removed from route");
    },
    onError: (error: Error) => {
      toast.error(`Failed to remove student: ${error.message}`);
    },
  });
}

// ============================================
// Transport Stats
// ============================================

export function useTransportStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["transport-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return transportApi.fetchTransportStats(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

// ============================================
// Aliases for compatibility
// ============================================

export function useAssignStudentToRoute() {
  return useAssignStudentTransport();
}

export function useRemoveStudentFromRoute() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "student_transport", assignmentId);

      const result = await transportApi.removeStudentFromRoute(assignmentId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "student.transport_removed",
        entityType: "student_transport",
        entityId: assignmentId,
        details: { removed: true },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["route-students"] });
      queryClient.invalidateQueries({ queryKey: ["route-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["student-transport"] });
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      toast.success("Student removed from route");
    },
    onError: (error: Error) => {
      toast.error(`Failed to remove student: ${error.message}`);
    },
  });
}

export function useRouteAssignments(routeId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["route-assignments", routeId],
    queryFn: async () => {
      if (!routeId) throw new Error("Route ID required");
      return transportApi.fetchRouteAssignments(routeId);
    },
    enabled: !!routeId && !!profile?.tenant_id,
  });
}

// ============================================
// Vehicle Hooks
// ============================================

export type { Vehicle, TransportTrip, FuelLog } from "@/lib/api/transport";

export function useVehicles() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["vehicles", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return transportApi.fetchVehicles(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useVehicle(vehicleId?: string) {
  return useQuery({
    queryKey: ["vehicle", vehicleId],
    queryFn: async () => {
      if (!vehicleId) throw new Error("Vehicle ID required");
      return transportApi.fetchVehicle(vehicleId);
    },
    enabled: !!vehicleId,
  });
}

export function useVehiclesDueService() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["vehicles-due-service", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return transportApi.fetchVehiclesDueService(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

// ============================================
// Transport Trip Hooks
// ============================================

export function useTransportTrips(limit?: number) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["transport-trips", profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return transportApi.fetchTransportTrips(profile.tenant_id, limit);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useTodayTrips() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["today-trips", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return transportApi.fetchTodayTrips(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useScheduleTrip() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: Omit<transportApi.TransportTrip, 'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'vehicle' | 'route'>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      const result = await transportApi.createTransportTrip(profile.tenant_id, input);
      
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "transport_trip.created",
        entityType: "transport_trip",
        entityId: result?.id,
        details: { purpose: input.purpose },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-trips"] });
      queryClient.invalidateQueries({ queryKey: ["today-trips"] });
      queryClient.invalidateQueries({ queryKey: ["transport-officer-stats"] });
      toast.success("Trip scheduled successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to schedule trip: ${error.message}`);
    },
  });
}

export function useUpdateTripStatus() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ tripId, status }: { tripId: string; status: transportApi.TransportTrip['status'] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      const result = await transportApi.updateTripStatus(tripId, status);
      
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "transport_trip.status_updated",
        entityType: "transport_trip",
        entityId: tripId,
        details: { status },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-trips"] });
      queryClient.invalidateQueries({ queryKey: ["today-trips"] });
      toast.success("Trip status updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update trip status: ${error.message}`);
    },
  });
}

// ============================================
// Fuel Log Hooks
// ============================================

export function useFuelLogs(limit?: number) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["fuel-logs", profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return transportApi.fetchFuelLogs(profile.tenant_id, limit);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateFuelLog() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: Omit<transportApi.FuelLog, 'id' | 'tenant_id' | 'created_at' | 'vehicle'>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      const result = await transportApi.createFuelLog(profile.tenant_id, input);
      
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "fuel_log.created",
        entityType: "fuel_log",
        entityId: result?.id,
        details: { liters: input.liters, cost: input.cost },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fuel-logs"] });
      toast.success("Fuel log recorded successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to record fuel log: ${error.message}`);
    },
  });
}

// ============================================
// Transport Officer Dashboard Stats
// ============================================

export function useTransportOfficerStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["transport-officer-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return transportApi.fetchTransportOfficerStats(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000, // 10 minutes - stats are relatively stable
    retry: 2,
  });
}

// ============================================
// Backwards Compatibility Aliases
// ============================================

// Alias for useVehicles to match some import expectations
export const useTransportVehicles = useVehicles;

// Alias for useCreateTransportRoute to match some import expectations
export const useCreateRoute = useCreateTransportRoute;

/**
 * Transport Drivers hook - fetches staff members with driver designation
 * Uses staff API with designation filter for proper service layer separation
 */
export function useTransportDrivers() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["transport-drivers", profile?.tenant_id, profile?.organization_id],
    queryFn: async () => {
      if (!profile?.tenant_id || !profile?.organization_id) {
        throw new Error("No tenant/organization context");
      }
      // Import staff API dynamically to avoid circular deps
      const { fetchStaff } = await import('@/lib/api/staff');
      const staffData = await fetchStaff({
        organizationId: profile.organization_id,
        search: 'driver', // Filter for driver designation
        employmentStatus: 'active',
      });
      // Transform to driver-specific format
      return staffData.map(staff => ({
        id: staff.id,
        name: (staff as unknown as { users?: { profiles?: { full_name?: string } } })?.users?.profiles?.full_name || staff.staff_number,
        license_number: undefined, // Would come from extended driver table if available
        status: staff.employment_status,
        staff_number: staff.staff_number,
        designation: staff.designation,
      }));
    },
    enabled: !!profile?.tenant_id && !!profile?.organization_id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  });
}
