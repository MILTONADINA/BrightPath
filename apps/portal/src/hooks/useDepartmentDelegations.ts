import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as staffApi from "@/lib/api/staff";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import {
  fetchHodDepartmentId,
  fetchDelegationsWithProfiles,
  revokeDelegationById,
  type DelegationWithProfile,
} from "@/lib/api/hod";

// Re-export types from API
export type { DelegationPermission, Delegation } from "@/lib/api/staff";
export type { DelegationWithProfile };
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

/**
 * Hook to check if user has delegated permission in a department
 */
export function useDepartmentDelegations(departmentId?: string) {
  const { user } = useAuth();

  const { data: delegations, isLoading } = useQuery({
    queryKey: ["user-delegations", user?.id, departmentId],
    queryFn: async () => {
      if (!user?.id || !departmentId) return [];
      return staffApi.fetchUserDelegations(user.id, departmentId);
    },
    enabled: !!user?.id && !!departmentId,
    staleTime: 300000, // 5 minutes
  });

  const hasDelegatedPermission = (permission: staffApi.DelegationPermission): boolean => {
    return delegations?.some((d) => d.permission === permission) || false;
  };

  const hasAnyDelegatedPermission = (permissions: staffApi.DelegationPermission[]): boolean => {
    return permissions.some((perm) => hasDelegatedPermission(perm));
  };

  return {
    delegations: delegations || [],
    isLoading,
    hasDelegatedPermission,
    hasAnyDelegatedPermission,
  };
}

/**
 * Hook to fetch HOD's department ID
 */
export function useHodDepartment() {
  const { user, profile } = useAuth();
  return useQuery({
    queryKey: ["hod-department", user?.id],
    queryFn: () => fetchHodDepartmentId(profile!.id!),
    enabled: !!user?.id && !!profile?.id,
    staleTime: 60 * 60 * 1000,
  });
}

/**
 * Hook to fetch delegations with profiles
 */
export function useDelegationsWithProfiles(departmentId?: string | null) {
  return useQuery({
    queryKey: ["department-delegations", departmentId],
    queryFn: () => fetchDelegationsWithProfiles(departmentId!),
    enabled: !!departmentId,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to revoke delegation
 */
export function useRevokeDelegation() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (delegationId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "revoke", "delegation", delegationId);
      
      const result = await revokeDelegationById(delegationId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "delegation.revoked",
        entityType: "delegation",
        entityId: delegationId,
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["department-delegations"] });
      toast({
        title: "Delegation revoked",
        description: "Permission has been removed successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

