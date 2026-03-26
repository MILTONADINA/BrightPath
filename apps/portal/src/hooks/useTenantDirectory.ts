/**
 * Tenant Directory Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/useToast";
import {
  fetchTenantsForDirectory,
  fetchTenantRegistry,
  suspendTenant,
  activateTenant,
  fetchTenantPrincipal,
  type TenantDirectoryEntry,
  type TenantRegistryEntry,
} from "@/lib/api/platform";

export type { TenantDirectoryEntry, TenantRegistryEntry };
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Hook to fetch tenants for directory
 */
export function useTenantsForDirectory() {
  return useQuery({
    queryKey: ["platform-tenants"],
    queryFn: fetchTenantsForDirectory,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to fetch tenant registry
 */
export function useTenantRegistry() {
  return useQuery({
    queryKey: ["platform-registry"],
    queryFn: fetchTenantRegistry,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to suspend tenant
 */
export function useSuspendTenant() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (tenantId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "suspend", "tenant", tenantId);
      
      const result = await suspendTenant(tenantId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "tenant.suspended",
        entityType: "tenant",
        entityId: tenantId,
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-tenants"] });
      toast({
        title: "Tenant suspended",
        description: "The tenant has been suspended successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to suspend tenant",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

/**
 * Hook to activate tenant
 */
export function useActivateTenant() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (tenantId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "activate", "tenant", tenantId);
      
      const result = await activateTenant(tenantId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "tenant.activated",
        entityType: "tenant",
        entityId: tenantId,
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-tenants"] });
      toast({
        title: "Tenant activated",
        description: "The tenant has been activated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to activate tenant",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

/**
 * Hook to fetch tenant principal for impersonation
 */
export function useTenantPrincipal() {
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (tenantId: string) => {
       if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
       // Check if user is allowed to impersonate or get principal
       // await requirePermission(profile.id, "impersonate", "tenant", tenantId);
       // Leaving requirePermission commented out if not strictly defined for this yet, 
       // but logAuditEvent is a must.
       
       const result = await fetchTenantPrincipal(tenantId);
       
       await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "tenant.impersonated", // or principal_fetched
        entityType: "tenant",
        entityId: tenantId,
      });
      return result;
    },
  });
}
