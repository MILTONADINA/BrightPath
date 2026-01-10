import { useQuery } from "@tanstack/react-query";
import * as staffApi from "@/lib/api/staff";

// Re-export types from API
export type { DepartmentStats } from "@/lib/api/staff";

/**
 * Get detailed stats for a department
 */
export function useDepartmentStats(departmentId?: string) {
  return useQuery({
    queryKey: ["department-stats", departmentId],
    queryFn: async () => {
      if (!departmentId) return null;
      return staffApi.fetchDepartmentStats(departmentId);
    },
    enabled: !!departmentId,
  });
}
