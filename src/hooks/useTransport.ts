/**
 * Transport Module Hooks
 *
 * Provides CRUD operations for transport routes, stops, and student assignments.
 * Part of Phase 3.3 Transport Module.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// ============================================
// Types
// ============================================

export interface TransportRoute {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  vehicle_number?: string;
  driver_name?: string;
  driver_phone?: string;
  conductor_name?: string;
  conductor_phone?: string;
  capacity: number;
  current_passengers: number;
  monthly_fee: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  stops?: RouteStop[];
}

export interface RouteStop {
  id: string;
  tenant_id: string;
  route_id: string;
  name: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  pickup_time?: string;
  dropoff_time?: string;
  stop_order: number;
  created_at: string;
}

export interface StudentTransport {
  id: string;
  tenant_id: string;
  student_id: string;
  route_id: string;
  pickup_stop_id?: string;
  dropoff_stop_id?: string;
  uses_morning: boolean;
  uses_afternoon: boolean;
  start_date: string;
  end_date?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Joined data
  student?: {
    id: string;
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  route?: { id: string; name: string };
  pickup_stop?: { id: string; name: string };
  dropoff_stop?: { id: string; name: string };
}

export interface CreateRouteInput {
  name: string;
  description?: string;
  vehicle_number?: string;
  driver_name?: string;
  driver_phone?: string;
  conductor_name?: string;
  conductor_phone?: string;
  capacity?: number;
  monthly_fee?: number;
}

export interface CreateStopInput {
  route_id: string;
  name: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  pickup_time?: string;
  dropoff_time?: string;
  stop_order?: number;
}

// ============================================
// Transport Route Hooks
// ============================================

/**
 * Fetch all transport routes
 */
export function useTransportRoutes() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["transport-routes", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      const { data, error } = await supabase
        .from("transport_routes")
        .select(
          `
          *,
          stops:route_stops(*)
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .order("name");

      if (error) throw error;
      return data as TransportRoute[];
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get a single transport route
 */
export function useTransportRoute(routeId?: string) {
  return useQuery({
    queryKey: ["transport-route", routeId],
    queryFn: async () => {
      if (!routeId) throw new Error("Route ID required");

      const { data, error } = await supabase
        .from("transport_routes")
        .select(
          `
          *,
          stops:route_stops(*)
        `
        )
        .eq("id", routeId)
        .single();

      if (error) throw error;
      return data as TransportRoute;
    },
    enabled: !!routeId,
  });
}

/**
 * Create a new transport route
 */
export function useCreateTransportRoute() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateRouteInput) => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      const { data, error } = await supabase
        .from("transport_routes")
        .insert({
          ...input,
          tenant_id: profile.tenant_id,
        })
        .select()
        .single();

      if (error) throw error;
      return data as TransportRoute;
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

/**
 * Update a transport route
 */
export function useUpdateTransportRoute() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<TransportRoute> & { id: string }) => {
      const { data, error } = await supabase
        .from("transport_routes")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as TransportRoute;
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

/**
 * Delete a transport route
 */
export function useDeleteTransportRoute() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (routeId: string) => {
      const { error } = await supabase
        .from("transport_routes")
        .delete()
        .eq("id", routeId);

      if (error) throw error;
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

/**
 * Create a route stop
 */
export function useCreateRouteStop() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateStopInput) => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      const { data, error } = await supabase
        .from("route_stops")
        .insert({
          ...input,
          tenant_id: profile.tenant_id,
        })
        .select()
        .single();

      if (error) throw error;
      return data as RouteStop;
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

/**
 * Update a route stop
 */
export function useUpdateRouteStop() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<RouteStop> & { id: string }) => {
      const { data, error } = await supabase
        .from("route_stops")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as RouteStop;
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

/**
 * Delete a route stop
 */
export function useDeleteRouteStop() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (stopId: string) => {
      const { error } = await supabase
        .from("route_stops")
        .delete()
        .eq("id", stopId);

      if (error) throw error;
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

/**
 * Get students assigned to a route
 */
export function useRouteStudents(routeId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["route-students", routeId],
    queryFn: async () => {
      if (!routeId) throw new Error("Route ID required");

      const { data, error } = await supabase
        .from("student_transport")
        .select(
          `
          *,
          student:students(id, first_name, last_name, admission_number),
          pickup_stop:route_stops!pickup_stop_id(id, name),
          dropoff_stop:route_stops!dropoff_stop_id(id, name)
        `
        )
        .eq("route_id", routeId)
        .eq("is_active", true)
        .order("created_at");

      if (error) throw error;
      return data as StudentTransport[];
    },
    enabled: !!routeId && !!profile?.tenant_id,
  });
}

/**
 * Get transport assignment for a student (parent view)
 */
export function useStudentTransport(studentId?: string) {
  return useQuery({
    queryKey: ["student-transport", studentId],
    queryFn: async () => {
      if (!studentId) throw new Error("Student ID required");

      const { data, error } = await supabase
        .from("student_transport")
        .select(
          `
          *,
          route:transport_routes(*),
          pickup_stop:route_stops!pickup_stop_id(*),
          dropoff_stop:route_stops!dropoff_stop_id(*)
        `
        )
        .eq("student_id", studentId)
        .eq("is_active", true)
        .single();

      if (error && error.code !== "PGRST116") throw error;
      return data as StudentTransport | null;
    },
    enabled: !!studentId,
  });
}

/**
 * Assign student to transport route
 */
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
      if (!profile?.tenant_id) throw new Error("No tenant context");

      const { data, error } = await supabase
        .from("student_transport")
        .insert({
          ...input,
          tenant_id: profile.tenant_id,
        })
        .select()
        .single();

      if (error) throw error;

      // Update passenger count
      await supabase.rpc("increment_route_passengers", {
        p_route_id: input.route_id,
      });

      return data as StudentTransport;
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

/**
 * Remove student from transport route
 */
export function useRemoveStudentTransport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, route_id }: { id: string; route_id: string }) => {
      const { error } = await supabase
        .from("student_transport")
        .update({
          is_active: false,
          end_date: new Date().toISOString().split("T")[0],
        })
        .eq("id", id);

      if (error) throw error;

      // Decrement passenger count
      await supabase.rpc("decrement_route_passengers", {
        p_route_id: route_id,
      });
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

/**
 * Get transport statistics
 */
export function useTransportStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["transport-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      // Fetch routes with stop counts
      const { data: routes, error } = await supabase
        .from("transport_routes")
        .select(`
          id, capacity, current_passengers, monthly_fee, is_active,
          stops:route_stops(id)
        `)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      const activeRoutes = routes?.filter((r) => r.is_active) || [];
      const totalCapacity = activeRoutes.reduce(
        (sum, r) => sum + r.capacity,
        0
      );
      const totalPassengers = activeRoutes.reduce(
        (sum, r) => sum + r.current_passengers,
        0
      );
      const monthlyRevenue = activeRoutes.reduce(
        (sum, r) => sum + r.monthly_fee * r.current_passengers,
        0
      );
      const totalStops = routes?.reduce(
        (sum, r) => sum + (r.stops?.length || 0),
        0
      ) || 0;
      const totalStudents = totalPassengers; // Alias for clarity

      return {
        totalRoutes: activeRoutes.length,
        totalStops,
        totalCapacity,
        totalPassengers,
        totalStudents,
        utilizationRate:
          totalCapacity > 0 ? (totalPassengers / totalCapacity) * 100 : 0,
        monthlyRevenue,
      };
    },
    enabled: !!profile?.tenant_id,
  });
}

// ============================================
// Aliases for compatibility
// ============================================

/**
 * Alias for useAssignStudentTransport
 */
export function useAssignStudentToRoute() {
  return useAssignStudentTransport();
}

/**
 * Alias for useRemoveStudentTransport  
 */
export function useRemoveStudentFromRoute() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      // First get the assignment to find route_id
      const { data: assignment, error: fetchError } = await supabase
        .from("student_transport")
        .select("id, route_id")
        .eq("id", assignmentId)
        .single();

      if (fetchError) throw fetchError;

      const { error } = await supabase
        .from("student_transport")
        .update({
          is_active: false,
          end_date: new Date().toISOString().split("T")[0],
        })
        .eq("id", assignmentId);

      if (error) throw error;

      // Decrement passenger count
      if (assignment?.route_id) {
        await supabase.rpc("decrement_route_passengers", {
          p_route_id: assignment.route_id,
        });
      }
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

/**
 * Alias for useRouteStudents - Get assignments for a route
 */
export function useRouteAssignments(routeId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["route-assignments", routeId],
    queryFn: async () => {
      if (!routeId) throw new Error("Route ID required");

      const { data, error } = await supabase
        .from("student_transport")
        .select(
          `
          id,
          student_id,
          route_id,
          student:students(id, first_name, last_name, admission_number)
        `
        )
        .eq("route_id", routeId)
        .eq("is_active", true)
        .order("created_at");

      if (error) throw error;
      return data;
    },
    enabled: !!routeId && !!profile?.tenant_id,
  });
}