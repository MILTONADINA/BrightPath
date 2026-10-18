/**
 * Shared Resources Hook - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as libraryApi from "@/lib/api/library";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { SharedResource, ResourcePermission } from "@/lib/api/library";

export function useSharedResources(resourceType?: string) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: resources, isLoading, error, refetch } = useQuery({
    queryKey: ["shared-resources", resourceType, profile?.tenant_id],
    queryFn: async () => {
      return libraryApi.fetchSharedResources(resourceType);
    },
    enabled: !!profile?.tenant_id,
  });

  const createMutation = useMutation({
    mutationFn: async (resourceData: {
      organization_id?: string; resource_type: string; title: string; description?: string | null;
      content?: Record<string, unknown> | string; file_paths?: string[]; tags?: string[]; is_published: boolean;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "shared_resources");

      const result = await libraryApi.createSharedResource(resourceData, profile.tenant_id, profile.id);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "shared_resource.created", entityType: "shared_resource", entityId: result?.id,
        details: { title: resourceData.title },
      });

      return result;
    },
    onSuccess: () => {
      toast({ title: "Resource created", description: "Resource is ready to be shared with other schools." });
      return queryClient.invalidateQueries({ queryKey: ["shared-resources"] });
    },
    onError: (error: unknown) => {
      toast({ title: "Failed to create resource", description: error instanceof Error ? error.message : 'Failed', variant: "destructive" });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async (resourceId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "shared_resources", resourceId);

      const result = await libraryApi.publishSharedResource(resourceId);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "shared_resource.published", entityType: "shared_resource", entityId: resourceId,
        details: { published: true },
      });

      return result;
    },
    onSuccess: () => {
      toast({ title: "Resource published", description: "Other schools in your organization can now access this resource." });
      return queryClient.invalidateQueries({ queryKey: ["shared-resources"] });
    },
    onError: (error: unknown) => {
      toast({ title: "Failed to publish resource", description: error instanceof Error ? error.message : 'Failed', variant: "destructive" });
    },
  });

  const grantPermissionMutation = useMutation({
    mutationFn: async (permissionData: {
      resource_id: string; tenant_id?: string | null; school_id?: string | null;
      access_level: 'view' | 'download' | 'edit' | 'admin'; expires_at?: string | null;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "resource_permissions");

      const result = await libraryApi.grantResourcePermission(permissionData, profile.id);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "resource_permission.granted", entityType: "resource_permission",
        details: { resourceId: permissionData.resource_id, accessLevel: permissionData.access_level },
      });

      return result;
    },
    onSuccess: () => {
      toast({ title: "Permission granted", description: "The school can now access this resource." });
      return queryClient.invalidateQueries({ queryKey: ["resource-permissions"] });
    },
    onError: (error: unknown) => {
      toast({ title: "Failed to grant permission", description: error instanceof Error ? error.message : 'Failed', variant: "destructive" });
    },
  });

  const logUsageMutation = useMutation({
    mutationFn: async ({ resourceId, action, metadata }: { resourceId: string; action: string; metadata?: Record<string, unknown> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      return libraryApi.logResourceUsage(resourceId, profile.tenant_id, profile.id, action, metadata);
    },
  });

  return {
    resources: resources || [], isLoading, error: (error as Error), refetch,
    createResource: createMutation.mutate, publishResource: publishMutation.mutate,
    grantPermission: grantPermissionMutation.mutate, logUsage: logUsageMutation.mutate,
    isCreating: createMutation.isPending, isPublishing: publishMutation.isPending, isGranting: grantPermissionMutation.isPending,
  };
}
