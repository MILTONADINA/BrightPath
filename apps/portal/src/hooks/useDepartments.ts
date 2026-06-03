import { useQuery } from "@tanstack/react-query";
import * as staffApi from "@/lib/api/staff";
import { useAuth } from "@/contexts/AuthContext";

// Re-export types from API
export type { Department } from "@/lib/api/staff";

export function useDepartments() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["departments", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id || !profile?.school_id) return [];
      return staffApi.fetchDepartments(profile.tenant_id, profile.school_id);
    },
    enabled: !!profile?.tenant_id && !!profile?.school_id,
  });
}
