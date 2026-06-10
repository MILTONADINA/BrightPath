import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { getErrorMessage } from "@/lib/error-utils";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { prodConsole } from "@/lib/production-logger";

export type Tenant = {
  id: string;
  name: string;
  organization_id: string;
  country_code: string;
  currency: string;
  tier: "free" | "gold" | "silver" | "platinum" | "diamond" | "custom";
  active: boolean;
  subdomain: string | null;
  institution_level: "primary" | "secondary" | "tvet" | "university";
  region: string;
  custom_domain: string | null;
  created_at: string;
  updated_at: string;
};

export function useTenants() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: tenants, isLoading, error } = useQuery({
    queryKey: ["tenants"],
    queryFn: async () => {
      // Use backend API for tenant management (platform admin only)
      try {
        const response = await backendApi.get('/platform/tenants');
        const body = response.data as unknown;
        // backendApi unwraps {success,data}; paginated endpoints nest {data,meta}
        const list = Array.isArray(body)
          ? body
          : ((body as { data?: Tenant[] })?.data ?? []);
        return list as Tenant[];
      } catch (error) {
        prodConsole.error('Failed to fetch tenants:', error);
        throw error;
      }
    },
  });

  const createTenant = useMutation({
    mutationFn: async (newTenant: Omit<Tenant, "id" | "created_at" | "updated_at">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check - platform admin only
      await requirePermission(profile.id, "create", "tenants");

      // Canonical platform-admin tenant creation lives under /platform/tenants
      // (sibling of the existing GET /platform/tenants + PATCH /platform/tenants/:id).
      const response = await backendApi.post('/platform/tenants', newTenant);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "tenant.created",
        entityType: "tenant",
        entityId: response.data?.id,
        details: { name: newTenant.name, tier: newTenant.tier },
      });

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      toast({
        title: "Success",
        description: "Tenant created successfully",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Error",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    },
  });

  const updateTenant = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Tenant> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check - platform admin only
      await requirePermission(profile.id, "update", "tenants", id);

      const response = await backendApi.patch(`/platform/tenants/${id}`, updates);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "tenant.updated",
        entityType: "tenant",
        entityId: id,
        details: { updates },
      });

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      toast({
        title: "Success",
        description: "Tenant updated successfully",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Error",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    },
  });

  const deleteTenant = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check - platform admin only
      await requirePermission(profile.id, "delete", "tenants", id);

      await backendApi.delete(`/platform/tenants/${id}`);

      // Audit log - critical operation
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "tenant.deleted",
        entityType: "tenant",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      toast({
        title: "Success",
        description: "Tenant deleted successfully",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Error",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    },
  });

  return {
    tenants,
    isLoading,
    error,
    createTenant,
    updateTenant,
    deleteTenant,
  };
}
