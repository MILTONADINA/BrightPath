import { useQuery } from "@tanstack/react-query";
import * as staffApi from "@/lib/api/staff";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Hook to get HOD's assigned department
 * Returns null if user is not an HOD or has no department assigned
 */
export function useHODDepartment() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["hod-department", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      return staffApi.fetchUserHODDepartment(user.id);
    },
    enabled: !!user?.id,
    staleTime: 10 * 60 * 1000, // 10 minutes - HOD assignments rarely change
    retry: 2,
  });
}

