/**
 * Vehicle, Trip, Fuel Log, Stats, and Driver Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as transportApi from "@/lib/api/transport";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";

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
// Vehicle Hooks
// ============================================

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

// Alias for useVehicles to match some import expectations
export const useTransportVehicles = useVehicles;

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
        // fetchStaff returns the staff row with include:{users,profiles}; the
        // name is on profiles.full_name (a SIBLING of users), NOT nested under
        // users. The old users.profiles.full_name path was always undefined so
        // every driver fell back to a bare staff_number.
        name: staff.profiles?.full_name || staff.staff_number,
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
