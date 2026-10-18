/**
 * Transport Route Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as transportApi from "@/lib/api/transport";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      await queryClient.invalidateQueries({ queryKey: ["transport-route"] });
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      toast.success("Route deleted successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete route: ${error.message}`);
    },
  });
}

// Alias for useCreateTransportRoute to match some import expectations
export const useCreateRoute = useCreateTransportRoute;
