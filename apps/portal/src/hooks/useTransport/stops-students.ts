/**
 * Route Stop and Student Transport Assignment Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as transportApi from "@/lib/api/transport";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      await queryClient.invalidateQueries({ queryKey: ["transport-route"] });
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      await queryClient.invalidateQueries({ queryKey: ["transport-route"] });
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      await queryClient.invalidateQueries({ queryKey: ["transport-route"] });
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["route-students"] });
      await queryClient.invalidateQueries({ queryKey: ["student-transport"] });
      await queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["route-students"] });
      await queryClient.invalidateQueries({ queryKey: ["student-transport"] });
      await queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      toast.success("Student removed from route");
    },
    onError: (error: Error) => {
      toast.error(`Failed to remove student: ${error.message}`);
    },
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["route-students"] });
      await queryClient.invalidateQueries({ queryKey: ["route-assignments"] });
      await queryClient.invalidateQueries({ queryKey: ["student-transport"] });
      await queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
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
