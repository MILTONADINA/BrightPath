/**
 * Shared Resources Hook
 * Manages multi-school resource sharing
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export interface SharedResource {
  id: string;
  organization_id: string;
  owner_tenant_id: string;
  resource_type: 'course_material' | 'assessment' | 'lesson_plan' | 'policy' | 'template';
  title: string;
  description: string | null;
  content: Record<string, unknown> | string;
  file_paths: string[];
  tags: string[];
  version: number;
  is_published: boolean;
  published_at: string | null;
  download_count: number;
  rating_avg: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResourcePermission {
  id: string;
  resource_id: string;
  tenant_id: string | null;
  school_id: string | null;
  access_level: 'view' | 'download' | 'edit' | 'admin';
  granted_by: string | null;
  granted_at: string;
  expires_at: string | null;
}

export function useSharedResources(resourceType?: string) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: resources, isLoading } = useQuery({
    queryKey: ["shared-resources", resourceType, profile?.tenant_id],
    queryFn: async () => {
      let query = supabase
        .from("library_books")
        .select("id, tenant_id, school_id, resource_type, title, description, file_url, file_size, mime_type, is_published, published_at, download_count, created_at, updated_at")
        .eq("is_published", true)
        .order("created_at", { ascending: false });

      if (resourceType) {
        query = query.eq("resource_type", resourceType);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  const createMutation = useMutation({
    mutationFn: async (resourceData: Omit<SharedResource, 'id' | 'created_at' | 'updated_at' | 'download_count' | 'rating_avg' | 'version' | 'published_at' | 'owner_tenant_id' | 'created_by'>) => {
      if (!profile?.tenant_id) throw new Error("User must belong to a tenant to create a resource.");

      const { data, error } = await supabase
        .from("library_books")
        .insert({
          ...resourceData,
          owner_tenant_id: profile.tenant_id,
          created_by: profile?.id ?? null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shared-resources"] });
      toast({
        title: "Resource created",
        description: "Resource is ready to be shared with other schools.",
      });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to create resource';
      toast({
        title: "Failed to create resource",
        description: message,
        variant: "destructive",
      });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async (resourceId: string) => {
      const { error } = await supabase
        .from("library_books")
        .update({
          is_published: true,
          published_at: new Date().toISOString(),
        })
        .eq("id", resourceId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shared-resources"] });
      toast({
        title: "Resource published",
        description: "Other schools in your organization can now access this resource.",
      });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to publish resource';
      toast({
        title: "Failed to publish resource",
        description: message,
        variant: "destructive",
      });
    },
  });

  const grantPermissionMutation = useMutation({
    mutationFn: async (permissionData: Omit<ResourcePermission, 'id' | 'granted_at' | 'granted_by'>) => {
      if (!profile?.id) throw new Error("User must be authenticated to grant permissions.");

      const { error } = await supabase
        .from("resource_permissions")
        .insert({
          ...permissionData,
          granted_by: profile.id,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["resource-permissions"] });
      toast({
        title: "Permission granted",
        description: "The school can now access this resource.",
      });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to grant permission';
      toast({
        title: "Failed to grant permission",
        description: message,
        variant: "destructive",
      });
    },
  });

  const logUsageMutation = useMutation({
    mutationFn: async ({ resourceId, action, metadata }: { resourceId: string; action: string; metadata?: Record<string, unknown> }) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("User and tenant context is required to log usage.");

      const { error } = await supabase
        .from("resource_usage_log")
        .insert({
          resource_id: resourceId,
          tenant_id: profile.tenant_id,
          user_id: profile.id,
          action,
          metadata: metadata || {},
        });

      if (error) throw error;

      // Increment download count if action is download
      if (action === 'download') {
        // Atomic increment using RPC function
        const { error } = await supabase.rpc('increment_resource_download', {
          p_resource_id: resourceId
        });

        if (error) {
          prodConsole.error('Failed to increment download count:', error);
          // Don't throw - download tracking failure shouldn't block the operation
        }
      }
    },
  });

  return {
    resources: resources || [],
    isLoading,
    createResource: createMutation.mutate,
    publishResource: publishMutation.mutate,
    grantPermission: grantPermissionMutation.mutate,
    logUsage: logUsageMutation.mutate,
    isCreating: createMutation.isPending,
    isPublishing: publishMutation.isPending,
    isGranting: grantPermissionMutation.isPending,
  };
}
