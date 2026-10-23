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

/** Mint the submission's intent once, before the mutation runs, so React Query retries re-send it. */
export function withTripIntent(
  draft: transportApi.TransportTripDraft & { intent_id?: string },
): transportApi.CreateTransportTripInput {
  return { ...draft, intent_id: draft.intent_id ?? crypto.randomUUID() };
}

export function useScheduleTrip() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (input: transportApi.CreateTransportTripInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // intent_id is part of the variables: a retry of this request replays the committed trip.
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
      void queryClient.invalidateQueries({ queryKey: ["transport-trips"] });
      void queryClient.invalidateQueries({ queryKey: ["today-trips"] });
      void queryClient.invalidateQueries({ queryKey: ["transport-officer-stats"] });
      toast.success("Trip scheduled successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to schedule trip: ${error.message}`);
    },
  });

  const { mutate, mutateAsync } = mutation;
  return {
    ...mutation,
    mutate: (
      draft: Parameters<typeof withTripIntent>[0],
      options?: Parameters<typeof mutate>[1],
    ) => mutate(withTripIntent(draft), options),
    mutateAsync: (
      draft: Parameters<typeof withTripIntent>[0],
      options?: Parameters<typeof mutateAsync>[1],
    ) => mutateAsync(withTripIntent(draft), options),
  };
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
      void queryClient.invalidateQueries({ queryKey: ["transport-trips"] });
      void queryClient.invalidateQueries({ queryKey: ["today-trips"] });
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
    mutationFn: async (input: Omit<transportApi.FuelLog, 'id' | 'tenant_id' | 'created_at' | 'vehicle' | 'recorded_by'>) => {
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
      void queryClient.invalidateQueries({ queryKey: ["fuel-logs"] });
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
export function useTransportDrivers(page = 1, search?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["transport-drivers", profile?.tenant_id, profile?.organization_id, page, search],
    queryFn: async () => {
      if (!profile?.tenant_id || !profile?.organization_id) {
        throw new Error("No tenant/organization context");
      }
      return transportApi.fetchTransportDrivers(page, 50, search);
    },
    enabled: !!profile?.tenant_id && !!profile?.organization_id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  });
}
