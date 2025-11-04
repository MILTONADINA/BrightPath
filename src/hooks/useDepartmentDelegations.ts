import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";

export type DelegationPermission = 
  | "verify_grades"
  | "approve_courses"
  | "send_communications"
  | "view_reports"
  | "manage_staff";

/**
 * Hook to check if user has delegated permission in a department
 */
export function useDepartmentDelegations(departmentId?: string) {
  const { user } = useAuth();

  const { data: delegations, isLoading } = useQuery({
    queryKey: ["user-delegations", user?.id, departmentId],
    queryFn: async () => {
      if (!user?.id || !departmentId) return [];

      const { data, error } = await supabase
        .from("department_delegations")
        .select("permission")
        .eq("delegate_id", user.id)
        .eq("department_id", departmentId)
        .is("revoked_at", null)
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);

      if (error) throw error;
      return data;
    },
    enabled: !!user?.id && !!departmentId,
    staleTime: 300000, // 5 minutes
  });

  const hasDelegatedPermission = (permission: DelegationPermission): boolean => {
    return delegations?.some((d) => d.permission === permission) || false;
  };

  const hasAnyDelegatedPermission = (permissions: DelegationPermission[]): boolean => {
    return permissions.some((perm) => hasDelegatedPermission(perm));
  };

  return {
    delegations: delegations || [],
    isLoading,
    hasDelegatedPermission,
    hasAnyDelegatedPermission,
  };
}
